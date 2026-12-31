package api

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"math"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

/* ── Official @stackfolk handle ── */

const officialHandle = "stackfolk"

// officialID stands for @stackfolk in follows. There is no such member, and real ids are UUIDs.
const officialID = "stackfolk"

// officialMember describes @stackfolk where a list needs a member.
func officialMember() *member {
	c := officialStackfolkCard()
	return &member{ID: officialID, Handle: c.Handle, Name: c.Name, Avatar: c.Avatar, Badges: []badge{*c.Badge}, Badge: c.Badge.ID,
		Headline: "Official Stackfolk Builder Network", Stack: []string{}}
}

// followable is a member, or @stackfolk.
func (s *Server) followable(ctx context.Context, handle string) (*member, error) {
	m, err := s.memberByHandle(ctx, handle)
	if err != nil && isOfficialHandle(handle) {
		return officialMember(), nil
	}
	return m, err
}

// officialFollows counts who follows @stackfolk, and tells whether the viewer (who may be nil) does.
func (s *Server) officialFollows(ctx context.Context, viewer *member) (followers int64, followed bool, err error) {
	if followers, err = s.db.follows.CountDocuments(ctx, bson.M{"to": officialID}); err != nil || viewer == nil {
		return followers, false, err
	}
	n, err := s.db.follows.CountDocuments(ctx, bson.M{"_id": viewer.ID + ":" + officialID})
	return followers, n > 0, err
}

var (
	handleOnlyShape = regexp.MustCompile(`^[a-z0-9_]{3,20}$`)
	officialTeam    = []string{"akshit", "akshittiwari", "akshittiwarii", "rajan", "lavish"}
)

// officialTier identifies Stackfolk's org account and core team accounts across all DBs.
func officialTier(handle string) string {
	h := strings.ToLower(strings.TrimPrefix(trim(handle), "@"))
	if h == officialHandle {
		return "org"
	}
	if slices.Contains(officialTeam, h) {
		return "team"
	}
	return ""
}

func officialStackfolkCard() memberCard {
	return memberCard{
		Handle:   officialHandle,
		Name:     "Stackfolk",
		Avatar:   "/apple-touch-icon.png",
		Badge:    &badge{ID: "official", Name: "Official", Icon: "sparkles", For: "Verified Stackfolk account"},
		Official: "org",
	}
}

func isOfficialHandle(h string) bool {
	return strings.EqualFold(trim(h), officialHandle)
}

func cleanHandleList(v any, maxItems int) []string {
	list, ok := v.([]any)
	if !ok {
		return nil
	}
	out := []string{}
	for _, raw := range list {
		h := strings.ToLower(strings.TrimPrefix(trim(str(raw)), "@"))
		if !handleOnlyShape.MatchString(h) {
			continue
		}
		if !slices.Contains(out, h) && len(out) < maxItems {
			out = append(out, h)
		}
	}
	return out
}

func cleanPostTags(v any, existing []string, maxItems int) []string {
	out := append([]string{}, existing...)
	list, ok := v.([]any)
	if !ok {
		return out
	}
	for _, raw := range list {
		t := strings.ToLower(strings.TrimPrefix(trim(str(raw)), "#"))
		t = strings.Map(func(r rune) rune {
			if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '_' || r == '-' {
				return r
			}
			return -1
		}, t)
		t = strings.Trim(t, "-_")
		if len(t) < 2 || len(t) > 30 {
			continue
		}
		if !slices.Contains(out, t) && len(out) < maxItems {
			out = append(out, t)
		}
	}
	return out
}

/* ── @mention / collaborator autocomplete endpoint ── */

func (s *Server) suggestMentions(r *request) error {
	ctx := r.Context()
	q := strings.ToLower(strings.TrimPrefix(cut(trim(r.URL.Query().Get("q")), 30), "@"))
	people := []memberCard{}
	hasOfficialDB := false

	filter := bson.M{"blocked": false}
	if q != "" {
		rx := bson.Regex{Pattern: "^" + escapeRegex(q), Options: "i"}
		rxAny := bson.Regex{Pattern: escapeRegex(q), Options: "i"}
		filter["$or"] = bson.A{bson.M{"handle": rx}, bson.M{"name": rxAny}}
	}
	list, err := find[member](ctx, s.db.members, filter,
		options.Find().SetSort(bson.D{{Key: "earned", Value: -1}, {Key: "handle", Value: 1}}).SetLimit(7))
	if err != nil {
		return err
	}
	for i := range list {
		if list[i].Handle == officialHandle {
			hasOfficialDB = true
		}
		people = append(people, list[i].card())
	}
	if !hasOfficialDB && (q == "" || strings.Contains(officialHandle, q) || strings.HasPrefix("stackfolk", q)) {
		people = append([]memberCard{officialStackfolkCard()}, people...)
		if len(people) > 7 {
			people = people[:7]
		}
	}
	return r.json(200, object{"people": people})
}

func escapeRegex(v string) string {
	var b strings.Builder
	for _, r := range v {
		if strings.ContainsRune(`\.+*?()|[]{}^$`, r) {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	return b.String()
}

/* ── Interaction Signals & Negative Feedback ── */

type interaction struct {
	ID        string    `bson:"_id"`
	MemberID  string    `bson:"memberId"`
	PostID    string    `bson:"postId"`
	AuthorID  string    `bson:"authorId"`
	Event     string    `bson:"event"`
	Kind      string    `bson:"kind,omitempty"`
	Tags      []string  `bson:"tags,omitempty"`
	Stack     []string  `bson:"stack,omitempty"`
	EventSlug string    `bson:"eventSlug,omitempty"`
	Weight    float64   `bson:"weight"`
	CreatedAt time.Time `bson:"createdAt"`
}

type userSignalState struct {
	ID           string               `bson:"_id"` // memberId
	HiddenPosts  []string             `bson:"hiddenPosts,omitempty"`
	MutedTags    map[string]time.Time `bson:"mutedTags,omitempty"`
	MutedAuthors map[string]time.Time `bson:"mutedAuthors,omitempty"`
	UpdatedAt    time.Time            `bson:"updatedAt"`
}

var signalWeights = map[string]float64{
	"open":             1.2,
	"dwell":            0.8,
	"like":             3.0,
	"reply":            4.5,
	"collab":           4.0,
	"link_open":        1.6,
	"tag_click":        1.8,
	"profile_visit":    1.5,
	"follow_from_post": 5.0,
	"apply_team":       4.5,
	"not_interested":   -6.0,
	"less_topic":       -4.0,
	"report":           -10.0,
}

func (s *Server) recordSignal(ctx context.Context, memberID string, p *post, eventName string) {
	if memberID == "" || p == nil {
		return
	}
	w, ok := signalWeights[eventName]
	if !ok {
		return
	}
	// Fire-and-forget safe write; never break primary action on analytics failure.
	_, _ = s.db.interactions.InsertOne(ctx, interaction{
		ID:        newID(),
		MemberID:  memberID,
		PostID:    p.ID,
		AuthorID:  p.AuthorID,
		Event:     eventName,
		Kind:      p.Kind,
		Tags:      p.Tags,
		Stack:     p.TechStack,
		EventSlug: p.EventSlug,
		Weight:    w,
		CreatedAt: time.Now(),
	})
}

func (s *Server) feedSignal(r *request, m *member) error {
	ctx := r.Context()
	eventName := trim(str(r.body["event"]))
	if _, ok := signalWeights[eventName]; !ok {
		return fail(400, "Unknown feedback signal.")
	}
	if _, err := s.rateLimit(ctx, "sig:"+m.ID, 180, 10, "Slow down."); err != nil {
		return err
	}
	postID := trim(str(r.body["postId"]))
	p, err := s.findPost(ctx, postID)
	if err != nil {
		return err
	}
	s.recordSignal(ctx, m.ID, p, eventName)

	if eventName == "not_interested" || eventName == "less_topic" {
		update := bson.M{
			"$set": bson.M{"updatedAt": time.Now()},
		}
		if eventName == "not_interested" {
			update["$addToSet"] = bson.M{"hiddenPosts": p.ID}
		}
		if eventName == "less_topic" {
			sets := bson.M{"updatedAt": time.Now()}
			tag := strings.ToLower(trim(str(r.body["tag"])))
			if tag != "" {
				sets["mutedTags."+tag] = time.Now().Add(30 * 24 * time.Hour)
			} else if len(p.Tags) > 0 {
				sets["mutedTags."+p.Tags[0]] = time.Now().Add(30 * 24 * time.Hour)
			}
			update["$set"] = sets
		}
		_, _ = s.db.userSignals.UpdateOne(ctx, bson.M{"_id": m.ID}, update, options.UpdateOne().SetUpsert(true))
	}
	return r.json(200, object{"ok": true})
}

/* ── Multi-Stage Unbiased "For You" Ranking Engine ── */

type affinityProfile struct {
	tags        map[string]float64
	kinds       map[string]float64
	stacks      map[string]float64
	authors     map[string]float64
	events      map[string]float64
	following   map[string]bool
	twoHop      map[string]float64
	hiddenPosts map[string]bool
	mutedTags   map[string]bool
	mutedAuthor map[string]bool
	hasHistory  bool
}

func newAffinityProfile() *affinityProfile {
	return &affinityProfile{
		tags:        map[string]float64{},
		kinds:       map[string]float64{},
		stacks:      map[string]float64{},
		authors:     map[string]float64{},
		events:      map[string]float64{},
		following:   map[string]bool{},
		twoHop:      map[string]float64{},
		hiddenPosts: map[string]bool{},
		mutedTags:   map[string]bool{},
		mutedAuthor: map[string]bool{},
	}
}

func (s *Server) buildAffinity(ctx context.Context, viewer *member, now time.Time) *affinityProfile {
	prof := newAffinityProfile()
	if viewer == nil {
		return prof
	}
	// Soft priors from profile interests and stack (lightweight, never locks user in).
	for _, it := range viewer.Interests {
		prof.tags[strings.ToLower(it)] += 1.4
	}
	for _, st := range viewer.Stack {
		prof.stacks[strings.ToLower(st)] += 1.4
	}

	// Explicit negative signals
	var sig userSignalState
	if err := s.db.userSignals.FindOne(ctx, bson.M{"_id": viewer.ID}).Decode(&sig); err == nil {
		for _, pid := range sig.HiddenPosts {
			prof.hiddenPosts[pid] = true
		}
		for t, exp := range sig.MutedTags {
			if now.Before(exp) {
				prof.mutedTags[strings.ToLower(t)] = true
			}
		}
		for a, exp := range sig.MutedAuthors {
			if now.Before(exp) {
				prof.mutedAuthor[a] = true
			}
		}
	}

	// Following graph + 2-hop social overlap
	follows, _ := find[follow](ctx, s.db.follows, bson.M{"from": viewer.ID}, options.Find().SetLimit(250))
	followedIDs := make([]string, 0, len(follows))
	for _, f := range follows {
		prof.following[f.To] = true
		followedIDs = append(followedIDs, f.To)
	}
	if len(followedIDs) > 0 {
		hop, _ := find[follow](ctx, s.db.follows, bson.M{"from": bson.M{"$in": followedIDs}}, options.Find().SetLimit(400))
		for _, f := range hop {
			if f.To != viewer.ID && !prof.following[f.To] {
				prof.twoHop[f.To] += 1.0
			}
		}
	}

	// Exponentially time-decayed behavioral history (7-day half-life)
	events, _ := find[interaction](ctx, s.db.interactions, bson.M{"memberId": viewer.ID},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(250))
	if len(events) > 0 {
		prof.hasHistory = true
	}
	const halfLifeHours = 7.0 * 24.0
	for _, ev := range events {
		ageH := math.Max(0, now.Sub(ev.CreatedAt).Hours())
		decay := math.Exp(-math.Ln2 * ageH / halfLifeHours)
		w := ev.Weight * decay
		if ev.AuthorID != "" {
			prof.authors[ev.AuthorID] += w
		}
		if ev.Kind != "" {
			prof.kinds[ev.Kind] += w * 0.65
		}
		if ev.EventSlug != "" {
			prof.events[strings.ToLower(ev.EventSlug)] += w * 0.85
		}
		for _, t := range ev.Tags {
			prof.tags[strings.ToLower(t)] += w
		}
		for _, st := range ev.Stack {
			prof.stacks[strings.ToLower(st)] += w * 0.9
		}
	}
	return prof
}

func (prof *affinityProfile) topTags(n int) []string {
	type kv struct {
		k string
		v float64
	}
	arr := []kv{}
	for k, v := range prof.tags {
		if v > 0.5 && !prof.mutedTags[k] {
			arr = append(arr, kv{k, v})
		}
	}
	sort.Slice(arr, func(i, j int) bool { return arr[i].v > arr[j].v })
	out := []string{}
	for i := 0; i < len(arr) && i < n; i++ {
		out = append(out, arr[i].k)
	}
	return out
}

type authorStats struct {
	followers int
	postCount int
	createdAt time.Time
}

type scoredPost struct {
	p       post
	score   float64
	bucket  string // in_network | affinity | proof | explore
	primary string
}

// deterministicJitter creates a tiny, non-gameable, symmetric tie-breaker that rotates every 2h.
func deterministicJitter(viewerKey, postID string, now time.Time) float64 {
	window := now.Unix() / 7200
	h := sha256.Sum256([]byte(viewerKey + ":" + postID + ":" + time.Unix(window*7200, 0).UTC().Format(time.RFC3339)))
	v := binary.BigEndian.Uint32(h[:4])
	return (float64(v)/float64(math.MaxUint32) - 0.5) * 0.35
}

func antiGamingPenalty(p post, seenTexts map[string]int) float64 {
	penalty := 0.0
	// Hashtag stuffing
	if len(p.Tags) > 5 {
		penalty += float64(len(p.Tags)-5) * 0.75
	}
	// Excessive @mentions
	if mentions := len(unique(mentionShape, p.Text, 12)); mentions > 5 {
		penalty += float64(mentions-5) * 0.85
	}
	// ALL-CAPS shouting
	letters, uppers := 0, 0
	for _, r := range p.Text {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') {
			letters++
			if r >= 'A' && r <= 'Z' {
				uppers++
			}
		}
	}
	if letters > 24 && float64(uppers)/float64(letters) > 0.68 {
		penalty += 1.4
	}
	// Low-entropy / repetitive word spam
	words := strings.Fields(strings.ToLower(p.Text))
	if len(words) >= 8 {
		uniq := map[string]bool{}
		for _, w := range words {
			uniq[w] = true
		}
		if float64(len(uniq))/float64(len(words)) < 0.45 {
			penalty += 1.8
		}
	}
	// Near-duplicate text flooding within candidate pool
	sig := strings.ToLower(strings.Join(words, " "))
	if len(sig) > 36 {
		sig = sig[:36]
	}
	if sig != "" {
		if seenTexts[sig] > 0 {
			penalty += 2.2
		}
		seenTexts[sig]++
	}
	return penalty
}

func artifactQuality(p post) float64 {
	q := 0.0
	if p.Proof != nil {
		q += 4.2
	} else if p.Repo != nil {
		q += 3.2
	}
	if p.DemoURL != "" {
		q += 2.1
	}
	if strings.Contains(p.Text, "```") {
		q += 2.6
	}
	if p.Image != "" {
		q += 1.9
	}
	if p.Project != "" {
		q += 1.3
	}
	if p.SolvedReplyID != "" || p.Bounty > 0 {
		q += 1.8
	}
	if p.Kind == "team" && len(p.Roles) > 0 {
		q += 1.4
	}
	if p.Preview != nil && p.Preview.Image != "" {
		q += 1.0
	}
	if len(p.Collaborators) > 0 {
		q += 0.7
	}
	// Mild clarity sweet spot (avoid rewarding 2-word filler OR dumping walls of text)
	n := len([]rune(p.Text))
	if n >= 60 && n <= 480 {
		q += 0.65
	} else if n < 18 && p.Image == "" && p.Proof == nil && p.Repo == nil {
		q -= 0.75
	}
	return q
}

func halfLifeFor(p post) float64 {
	switch {
	case p.Kind == "shipped" && (p.Proof != nil || p.Repo != nil || p.DemoURL != ""):
		return 60.0
	case p.Kind == "question" && p.SolvedReplyID == "":
		return 36.0
	case p.Kind == "question" && p.SolvedReplyID != "":
		return 54.0
	case p.Kind == "team":
		return 42.0
	default:
		return 22.0
	}
}

func scoreCandidate(p post, prof *affinityProfile, st authorStats, seenTexts map[string]int, viewerKey string, now time.Time) scoredPost {
	quality := artifactQuality(p)

	// Bounded multi-feature personalized relevance (prevents filter bubbles)
	rawRel := 0.0
	if prof.following[p.AuthorID] {
		rawRel += 1.5
	}
	if hop := prof.twoHop[p.AuthorID]; hop > 0 {
		rawRel += math.Min(1.2, math.Log1p(hop)*0.55)
	}
	rawRel += math.Tanh(prof.authors[p.AuthorID]/4.0) * 2.2
	rawRel += math.Tanh(prof.kinds[p.Kind]/5.0) * 1.1
	if p.EventSlug != "" {
		rawRel += math.Tanh(prof.events[strings.ToLower(p.EventSlug)]/4.0) * 1.4
	}
	tagSum := 0.0
	for _, t := range p.Tags {
		tagSum += prof.tags[strings.ToLower(t)]
	}
	rawRel += math.Tanh(tagSum/4.0) * 2.6

	stackSum := 0.0
	for _, s := range p.TechStack {
		stackSum += prof.stacks[strings.ToLower(s)]
	}
	rawRel += math.Tanh(stackSum/3.5) * 1.9

	// Negative feedback suppression
	mutedHit := 0.0
	for _, t := range p.Tags {
		if prof.mutedTags[strings.ToLower(t)] {
			mutedHit += 4.5
		}
	}
	if prof.mutedAuthor[p.AuthorID] {
		mutedHit += 6.0
	}

	// Follower-normalized Bayesian engagement (eliminates large-account bias!)
	rawEng := float64(p.Replies)*1.5 + float64(p.Likes)*0.75
	if p.SolvedReplyID != "" {
		rawEng += 2.0
	}
	reachNorm := math.Log10(float64(max(0, st.followers)) + 10.0)
	engagement := math.Min(3.4, math.Log1p(rawEng)/reachNorm*1.45)

	// Fairness cold-start lift for smaller / newer creators (symmetric, zero VIP bias)
	fairness := 0.0
	if st.followers <= 20 || (!st.createdAt.IsZero() && now.Sub(st.createdAt).Hours() < 14*24) {
		fairness = 0.85
	}
	if st.postCount > 0 && st.postCount <= 5 {
		fairness += 0.4
	}

	penalty := antiGamingPenalty(p, seenTexts)
	jitter := deterministicJitter(viewerKey, p.ID, now)

	base := 1.0 + quality*0.85 + rawRel*0.95 + engagement + fairness - penalty - mutedHit + jitter
	ageHours := math.Max(0, now.Sub(p.CreatedAt).Hours())
	hl := halfLifeFor(p)
	final := base / math.Pow(1+ageHours/hl, 0.78)

	bucket := "proof"
	switch {
	case prof.following[p.AuthorID]:
		bucket = "in_network"
	case tagSum+stackSum > 1.2 || prof.authors[p.AuthorID] > 1.2:
		bucket = "affinity"
	case quality >= 2.2:
		bucket = "proof"
	default:
		bucket = "explore"
	}

	primary := p.Kind
	if len(p.Tags) > 0 {
		primary = p.Kind + ":" + p.Tags[0]
	}
	return scoredPost{p: p, score: final, bucket: bucket, primary: primary}
}

// diversityRerank enforces author spacing, topic variety, and periodic unbiased explore slots.
func diversityRerank(scored []scoredPost, limit int) []post {
	pool := append([]scoredPost{}, scored...)
	out := make([]post, 0, min(limit, len(pool)))
	authorCount := map[string]int{}
	lastAuthor := ""
	lastPrimary := ""

	for len(out) < limit && len(pool) > 0 {
		wantExplore := len(out)%6 == 5
		bestIdx := 0
		bestAdj := -1e18

		for i, c := range pool {
			adj := c.score
			// Strongly avoid consecutive posts by the same author
			if c.p.AuthorID == lastAuthor {
				adj -= 3.5
			}
			// Progressive fatigue for same author appearing repeatedly on one screen
			if cnt := authorCount[c.p.AuthorID]; cnt > 0 {
				adj -= float64(cnt) * 1.15
			}
			// Topic / kind diversity penalty
			if c.primary != "" && c.primary == lastPrimary {
				adj -= 1.2
			}
			// Unbiased serendipity slot every 6th item
			if wantExplore && (c.bucket == "explore" || c.bucket == "proof") {
				adj += 1.6
			}
			if adj > bestAdj {
				bestAdj = adj
				bestIdx = i
			}
		}

		chosen := pool[bestIdx]
		pool = append(pool[:bestIdx], pool[bestIdx+1:]...)
		out = append(out, chosen.p)
		authorCount[chosen.p.AuthorID]++
		lastAuthor = chosen.p.AuthorID
		lastPrimary = chosen.primary
	}
	return out
}

func (s *Server) forYouFeed(ctx context.Context, viewer *member, offset, pageSize int) ([]post, string, error) {
	now := time.Now()
	prof := s.buildAffinity(ctx, viewer, now)
	hidden := []string{}
	if viewer != nil {
		var err error
		if hidden, err = s.blockedWith(ctx, viewer.ID); err != nil {
			return nil, "", err
		}
	}

	baseFilter := bson.M{"hidden": false, "replyTo": ""}
	if len(hidden) > 0 {
		baseFilter["authorId"] = bson.M{"$nin": hidden}
	}

	// Candidate Source 1: Fresh global pool
	candidates, err := find[post](ctx, s.db.posts, baseFilter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(80))
	if err != nil {
		return nil, "", err
	}
	seenIDs := map[string]bool{}
	add := func(list []post) {
		for _, p := range list {
			if seenIDs[p.ID] || prof.hiddenPosts[p.ID] {
				continue
			}
			seenIDs[p.ID] = true
			candidates = append(candidates, p)
		}
	}
	for _, p := range candidates {
		seenIDs[p.ID] = true
	}

	since30 := now.Add(-30 * 24 * time.Hour)
	// Candidate Source 2: In-network (following)
	if len(prof.following) > 0 {
		fids := make([]string, 0, len(prof.following))
		for id := range prof.following {
			fids = append(fids, id)
		}
		if net, err := find[post](ctx, s.db.posts, bson.M{
			"hidden": false, "replyTo": "", "authorId": bson.M{"$in": fids}, "createdAt": bson.M{"$gte": since30},
		}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(40)); err == nil {
			add(net)
		}
	}
	// Candidate Source 3: Topic/tag affinity out-of-network
	if topTags := prof.topTags(8); len(topTags) > 0 {
		if rel, err := find[post](ctx, s.db.posts, bson.M{
			"hidden": false, "replyTo": "", "tags": bson.M{"$in": topTags}, "createdAt": bson.M{"$gte": since30},
		}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(40)); err == nil {
			add(rel)
		}
	}
	// Candidate Source 4: High-artifact / proof-of-work discovery
	if proofs, err := find[post](ctx, s.db.posts, bson.M{
		"hidden": false, "replyTo": "", "kind": "shipped", "createdAt": bson.M{"$gte": since30},
	}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(25)); err == nil {
		add(proofs)
	}

	// Remove explicitly hidden posts
	filtered := make([]post, 0, len(candidates))
	authorSet := map[string]bool{}
	for _, p := range candidates {
		if prof.hiddenPosts[p.ID] {
			continue
		}
		filtered = append(filtered, p)
		authorSet[p.AuthorID] = true
	}

	// Gather lightweight author stats for unbiased follower-reach normalization & cold-start lift
	authorIDs := make([]string, 0, len(authorSet))
	for id := range authorSet {
		authorIDs = append(authorIDs, id)
	}
	stats := map[string]authorStats{}
	if len(authorIDs) > 0 {
		if mems, err := find[member](ctx, s.db.members, bson.M{"_id": bson.M{"$in": authorIDs}},
			options.Find().SetProjection(bson.M{"_id": 1, "createdAt": 1})); err == nil {
			for _, m := range mems {
				stats[m.ID] = authorStats{createdAt: m.CreatedAt}
			}
		}
		if cur, err := s.db.follows.Aggregate(ctx, bson.A{
			bson.M{"$match": bson.M{"to": bson.M{"$in": authorIDs}}},
			bson.M{"$group": bson.M{"_id": "$to", "n": bson.M{"$sum": 1}}},
		}); err == nil {
			var rows []struct {
				ID string `bson:"_id"`
				N  int    `bson:"n"`
			}
			_ = cur.All(ctx, &rows)
			for _, r := range rows {
				st := stats[r.ID]
				st.followers = r.N
				stats[r.ID] = st
			}
		}
		if cur, err := s.db.posts.Aggregate(ctx, bson.A{
			bson.M{"$match": bson.M{"authorId": bson.M{"$in": authorIDs}, "hidden": false, "replyTo": ""}},
			bson.M{"$group": bson.M{"_id": "$authorId", "n": bson.M{"$sum": 1}}},
		}); err == nil {
			var rows []struct {
				ID string `bson:"_id"`
				N  int    `bson:"n"`
			}
			_ = cur.All(ctx, &rows)
			for _, r := range rows {
				st := stats[r.ID]
				st.postCount = r.N
				stats[r.ID] = st
			}
		}
	}

	viewerKey := "anon"
	if viewer != nil {
		viewerKey = viewer.ID
	}
	seenTexts := map[string]int{}
	scored := make([]scoredPost, 0, len(filtered))
	for _, p := range filtered {
		scored = append(scored, scoreCandidate(p, prof, stats[p.AuthorID], seenTexts, viewerKey, now))
	}
	sort.SliceStable(scored, func(i, j int) bool { return scored[i].score > scored[j].score })

	ranked := diversityRerank(scored, offset+pageSize+1)
	if offset >= len(ranked) {
		return []post{}, "", nil
	}
	end := min(len(ranked), offset+pageSize)
	next := ""
	if len(ranked) > offset+pageSize {
		next = formatOffset(offset + pageSize)
	}
	return ranked[offset:end], next, nil
}

func formatOffset(n int) string {
	if n <= 0 {
		return ""
	}
	return "fy_" + strconv.Itoa(n)
}

func parseOffset(raw string) (int, bool) {
	if !strings.HasPrefix(raw, "fy_") {
		return 0, false
	}
	n, err := strconv.Atoi(raw[3:])
	if err != nil || n < 0 {
		return 0, false
	}
	return n, true
}

func init() {
	// Ensure errors package stays available if needed later.
	_ = errors.Is
}
