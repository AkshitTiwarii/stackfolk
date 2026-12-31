package api

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// The community feed: posts, replies, likes, follows, notifications and reports.

const (
	maxPost  = 600
	maxPhoto = 350 * 1024 // the browser shrinks photos to fit
	feedSize = 20
	noPost   = "This post is not here any more."
	noMember = "We could not find that person."
)

var postKinds = []string{"", "shipped", "question", "team"}

type post struct {
	ID        string    `bson:"_id"`
	AuthorID  string    `bson:"authorId"`
	Kind      string    `bson:"kind"`
	Text      string    `bson:"text"`
	Tags      []string  `bson:"tags"`
	Image     string    `bson:"image,omitempty"`
	ImageAlt  string    `bson:"imageAlt,omitempty"`
	ReplyTo   string    `bson:"replyTo"` // "" for a post of its own
	Likes         int       `bson:"likes"`
	Replies       int       `bson:"replies"`
	Hidden        bool      `bson:"hidden"` // the author is blocked
	CreatedAt     time.Time `bson:"createdAt"`
	DemoURL       string    `bson:"demoUrl,omitempty"`
	RepoURL       string    `bson:"repoUrl,omitempty"`
	Repo          *repoMeta `bson:"repo,omitempty"`
	TechStack     []string  `bson:"techStack,omitempty"`
	Roles         []string  `bson:"roles,omitempty"`
	Timeline      string           `bson:"timeline,omitempty"`
	EventSlug     string           `bson:"eventSlug,omitempty"`
	SolvedReplyID string           `bson:"solvedReplyId,omitempty"`
	Preview       *linkPreviewData `bson:"preview,omitempty"`
	Proof         *shipProof       `bson:"proof,omitempty"`
	Project       string           `bson:"project,omitempty"`
	ProjectName   string           `bson:"projectName,omitempty"`
	Bounty        int              `bson:"bounty,omitempty"`
	PairOffer     bool             `bson:"pairOffer,omitempty"`
	Collaborators []string         `bson:"collaborators,omitempty"`
	Tagged        []string         `bson:"tagged,omitempty"`
}

type like struct {
	ID       string `bson:"_id"` // post:member, so nobody can like twice
	PostID   string `bson:"postId"`
	MemberID string `bson:"memberId"`
}

type follow struct {
	ID   string `bson:"_id"` // from:to
	From string `bson:"from"`
	To   string `bson:"to"`
}

type postJSON struct {
	ID            string     `json:"id"`
	Author        memberCard `json:"author"`
	Kind          string     `json:"kind"`
	Text          string     `json:"text"`
	Image         string     `json:"image"`
	ImageAlt      string     `json:"imageAlt"`
	ReplyTo       string     `json:"replyTo"`
	Likes         int        `json:"likes"`
	Replies       int        `json:"replies"`
	Liked         bool       `json:"liked"`
	Mine          bool       `json:"mine"`
	CreatedAt     *string    `json:"createdAt"`
	DemoURL       string     `json:"demoUrl,omitempty"`
	RepoURL       string     `json:"repoUrl,omitempty"`
	Repo          *repoMeta  `json:"repo,omitempty"`
	TechStack     []string   `json:"techStack,omitempty"`
	Roles         []string   `json:"roles,omitempty"`
	Timeline      string           `json:"timeline,omitempty"`
	EventSlug     string           `json:"eventSlug,omitempty"`
	SolvedReplyID string           `json:"solvedReplyId,omitempty"`
	Preview       *linkPreviewData `json:"preview,omitempty"`
	Proof         *shipProof       `json:"proof,omitempty"`
	Project       string           `json:"project,omitempty"`
	ProjectName   string           `json:"projectName,omitempty"`
	Bounty        int              `json:"bounty,omitempty"`
	PairOffer     bool             `json:"pairOffer,omitempty"`
	Tags          []string         `json:"tags,omitempty"`
	Collaborators []memberCard     `json:"collaborators,omitempty"`
	Tagged        []memberCard     `json:"tagged,omitempty"`
}

func (s *Server) membersByID(ctx context.Context, ids []string) (map[string]*member, error) {
	list, err := find[member](ctx, s.db.members, bson.M{"_id": bson.M{"$in": ids}})
	out := map[string]*member{}
	for i := range list {
		out[list[i].ID] = &list[i]
	}
	return out, err
}

// shapePosts adds the authors and whether the viewer (who may be nil) liked each post.
func (s *Server) shapePosts(ctx context.Context, list []post, viewer *member) ([]postJSON, error) {
	authorIDs, likeIDs := make([]string, len(list)), make([]string, len(list))
	extraHandles := []string{}
	for i, p := range list {
		authorIDs[i] = p.AuthorID
		if viewer != nil {
			likeIDs[i] = p.ID + ":" + viewer.ID
		}
		for _, h := range p.Collaborators {
			if !slices.Contains(extraHandles, h) {
				extraHandles = append(extraHandles, h)
			}
		}
		for _, h := range p.Tagged {
			if !slices.Contains(extraHandles, h) {
				extraHandles = append(extraHandles, h)
			}
		}
	}
	authors, err := s.membersByID(ctx, authorIDs)
	if err != nil {
		return nil, err
	}
	byHandle := map[string]memberCard{officialHandle: officialStackfolkCard()}
	if len(extraHandles) > 0 {
		if extra, err := find[member](ctx, s.db.members, bson.M{"handle": bson.M{"$in": extraHandles}, "blocked": false}); err == nil {
			for i := range extra {
				byHandle[extra[i].Handle] = extra[i].card()
			}
		}
	}
	cardsFor := func(handles []string) []memberCard {
		if len(handles) == 0 {
			return nil
		}
		cards := make([]memberCard, 0, len(handles))
		for _, h := range handles {
			if c, ok := byHandle[h]; ok {
				cards = append(cards, c)
			}
		}
		return cards
	}
	liked := map[string]bool{}
	if viewer != nil {
		likes, err := find[like](ctx, s.db.likes, bson.M{"_id": bson.M{"$in": likeIDs}})
		if err != nil {
			return nil, err
		}
		for _, l := range likes {
			liked[l.PostID] = true
		}
	}
	out := []postJSON{}
	for _, p := range list {
		if a := authors[p.AuthorID]; a != nil {
			out = append(out, postJSON{
				ID: p.ID, Author: a.card(), Kind: p.Kind, Text: p.Text, Image: p.Image, ImageAlt: p.ImageAlt,
				ReplyTo: p.ReplyTo, Likes: p.Likes, Replies: p.Replies,
				Liked: liked[p.ID], Mine: viewer != nil && viewer.ID == p.AuthorID, CreatedAt: iso(&p.CreatedAt),
				DemoURL: p.DemoURL, RepoURL: p.RepoURL, Repo: p.Repo, TechStack: p.TechStack,
				Roles: p.Roles, Timeline: p.Timeline, EventSlug: p.EventSlug, SolvedReplyID: p.SolvedReplyID,
				Preview: p.Preview, Proof: p.Proof, Project: p.Project, ProjectName: p.ProjectName,
				Bounty: p.Bounty, PairOffer: p.PairOffer, Tags: p.Tags,
				Collaborators: cardsFor(p.Collaborators), Tagged: cardsFor(p.Tagged),
			})
		}
	}
	return out, nil
}

/* ── Reading ── */

// feed lists posts, newest first: all of them, or by tag, kind, author or the people the viewer follows.
func (s *Server) feed(r *request) error {
	ctx, q := r.Context(), r.URL.Query()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	filter := bson.M{"hidden": false, "replyTo": ""}
	if v := q.Get("tag"); v != "" {
		filter["tags"] = strings.ToLower(v)
		delete(filter, "replyTo")
	}
	if v := q.Get("kind"); v != "" {
		filter["kind"] = v
	}
	if v := s.cleanEventSlug(q.Get("event")); v != "" {
		filter["$or"] = bson.A{bson.M{"eventSlug": v}, bson.M{"tags": v}}
	}
	if v := q.Get("by"); v != "" {
		if isOfficialHandle(v) {
			if m, err := s.memberByHandle(ctx, v); err == nil {
				filter["$or"] = bson.A{bson.M{"authorId": m.ID}, bson.M{"collaborators": officialHandle}, bson.M{"tagged": officialHandle}}
			} else {
				filter["$or"] = bson.A{bson.M{"collaborators": officialHandle}, bson.M{"tagged": officialHandle}, bson.M{"text": bson.Regex{Pattern: `@stackfolk\b`, Options: "i"}}}
			}
		} else {
			author, err := s.memberByHandle(ctx, v)
			if err != nil {
				return err
			}
			filter["$or"] = bson.A{bson.M{"authorId": author.ID}, bson.M{"collaborators": author.Handle}}
		}
		delete(filter, "replyTo")
	}
	if q.Get("following") != "" {
		if viewer == nil {
			return fail(401, "Please sign in first.")
		}
		follows, err := find[follow](ctx, s.db.follows, bson.M{"from": viewer.ID})
		if err != nil {
			return err
		}
		ids := []string{viewer.ID}
		for _, f := range follows {
			ids = append(ids, f.To)
		}
		filter["authorId"] = bson.M{"$in": ids}
	}
	beforeRaw := q.Get("before")
	fyOffset, isFYPage := parseOffset(beforeRaw)
	isForYou := q.Get("tag") == "" && q.Get("kind") == "" && q.Get("by") == "" && q.Get("following") == "" && q.Get("event") == "" && q.Get("sort") != "latest" && (beforeRaw == "" || isFYPage)
	if isForYou {
		list, next, err := s.forYouFeed(ctx, viewer, fyOffset, feedSize)
		if err != nil {
			return err
		}
		posts, err := s.shapePosts(ctx, list, viewer)
		if err != nil {
			return err
		}
		if viewer == nil {
			r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=60")
		}
		return r.json(200, object{"posts": posts, "next": next})
	}
	// "before" is the time and id of the last post on the page before this one
	if ms, id, ok := strings.Cut(beforeRaw, "_"); ok {
		n, err := strconv.ParseInt(ms, 10, 64)
		if err != nil {
			return fail(400, "That request could not be read.")
		}
		at := time.UnixMilli(n)
		filter["$or"] = bson.A{bson.M{"createdAt": bson.M{"$lt": at}}, bson.M{"createdAt": at, "_id": bson.M{"$lt": id}}}
	}
	list, err := find[post](ctx, s.db.posts, filter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(feedSize+1))
	if err != nil {
		return err
	}
	next := ""
	if len(list) > feedSize {
		list = list[:feedSize]
		last := list[feedSize-1]
		next = fmt.Sprintf("%d_%s", last.CreatedAt.UnixMilli(), last.ID)
	}
	posts, err := s.shapePosts(ctx, list, viewer)
	if err != nil {
		return err
	}
	if viewer == nil && q.Get("following") == "" {
		r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=60")
	}
	return r.json(200, object{"posts": posts, "next": next})
}

func (s *Server) findPost(ctx context.Context, id string) (*post, error) {
	var p post
	err := s.db.posts.FindOne(ctx, bson.M{"_id": id, "hidden": false}).Decode(&p)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, noPost)
	}
	return &p, err
}

// thread is a post, the one it answers, and its replies.
func (s *Server) thread(r *request) error {
	ctx := r.Context()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	p, err := s.findPost(ctx, r.id)
	if err != nil {
		return err
	}
	parents := []post{}
	if p.ReplyTo != "" {
		if parents, err = find[post](ctx, s.db.posts, bson.M{"_id": p.ReplyTo, "hidden": false}); err != nil {
			return err
		}
	}
	replies, err := find[post](ctx, s.db.posts, bson.M{"replyTo": p.ID, "hidden": false},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: 1}, {Key: "_id", Value: 1}}).SetLimit(200))
	if err != nil {
		return err
	}
	all, err := s.shapePosts(ctx, slices.Concat(parents, []post{*p}, replies), viewer)
	if err != nil {
		return err
	}
	at := slices.IndexFunc(all, func(v postJSON) bool { return v.ID == p.ID })
	if at < 0 {
		return fail(404, noPost)
	}
	var parent *postJSON
	if at > 0 {
		parent = &all[0]
	}
	threadReplies := all[at+1:]
	if p.SolvedReplyID != "" {
		if idx := slices.IndexFunc(threadReplies, func(v postJSON) bool { return v.ID == p.SolvedReplyID }); idx > 0 {
			solved := threadReplies[idx]
			threadReplies = append([]postJSON{solved}, append(threadReplies[:idx], threadReplies[idx+1:]...)...)
		}
	}
	return r.json(200, object{"post": all[at], "parent": parent, "replies": threadReplies})
}

/* ── Writing ── */

var (
	codeBlock    = regexp.MustCompile("(?s)```.*?(```|$)|`[^`\n]*`")
	tagShape     = regexp.MustCompile(`(?:^|[^\p{L}\p{N}_&/#])#([\p{L}\p{M}\p{N}_]{2,30})`)
	mentionShape = regexp.MustCompile(`(?:^|[^\w@/.])@(\w{3,20})`)
)

// unique collects the first group of every match outside code, in lower case.
func unique(shape *regexp.Regexp, text string, max int) []string {
	out := []string{}
	for _, m := range shape.FindAllStringSubmatch(codeBlock.ReplaceAllString(text, " "), -1) {
		if v := strings.ToLower(m[1]); len(out) < max && !slices.Contains(out, v) {
			out = append(out, v)
		}
	}
	return out
}

func (s *Server) createPost(r *request, m *member) error {
	ctx := r.Context()
	text := trim(str(r.body["text"]))
	photo := str(r.body["photo"])
	if text == "" && photo == "" {
		return failField(400, "Write something first.", "text")
	}
	if length(text) > maxPost {
		return failField(400, fmt.Sprintf("That is too long. The limit is %d characters.", maxPost), "text")
	}
	if _, err := s.rateLimit(ctx, "post:"+m.ID, 20, 10, "You are posting very fast. Take a short break and try again."); err != nil {
		return err
	}
	p := post{
		ID: newID(), AuthorID: m.ID, Text: text, Tags: cleanPostTags(r.body["postTags"], unique(tagShape, text, 8), 8),
		Kind: oneOf(str(r.body["kind"]), postKinds, ""), CreatedAt: time.Now().Truncate(time.Millisecond),
	}
	if collabs := cleanHandleList(r.body["collaborators"], 5); len(collabs) > 0 {
		for _, h := range collabs {
			if h != m.Handle {
				p.Collaborators = append(p.Collaborators, h)
			}
		}
	}
	if tagged := cleanHandleList(r.body["tagged"], 8); len(tagged) > 0 {
		for _, h := range tagged {
			if h != m.Handle {
				p.Tagged = append(p.Tagged, h)
			}
		}
	}
	if p.Kind == "shipped" {
		p.DemoURL = readSafeHTTPS(str(r.body["demoUrl"]))
		if rawRepo := str(r.body["repoUrl"]); rawRepo != "" {
			if _, _, canonical, ok := parseGitHubRepo(rawRepo); ok {
				p.RepoURL = canonical
				if meta, err := s.fetchGitHubRepo(ctx, canonical); err == nil {
					p.Repo = meta
				}
			}
		}
		if rawProof := str(r.body["proofUrl"]); rawProof != "" {
			if proof, err := s.fetchShipProof(ctx, rawProof); err == nil && proof != nil {
				p.Proof = proof
			}
		} else if p.RepoURL != "" {
			if proof, err := s.fetchShipProof(ctx, p.RepoURL); err == nil && proof != nil {
				p.Proof = proof
			}
		}
		p.TechStack = cleanStringList(r.body["techStack"], 6, 24)
	}
	if p.Kind == "question" {
		bounty := int(toFloat(r.body["bounty"]))
		if bounty > 0 && bounty <= 100 {
			p.Bounty = bounty
		}
		p.PairOffer = r.body.truthy("pairOffer")
	}
	if projName := cut(trim(str(r.body["project"])), 40); projName != "" {
		if slug := slugifyProject(projName); slug != "" {
			p.Project = slug
			p.ProjectName = projName
		}
	}
	if p.Kind == "team" {
		p.Roles = cleanAllowedRoles(r.body["roles"])
		p.Timeline = cut(trim(str(r.body["timeline"])), 40)
	}
	p.EventSlug = s.cleanEventSlug(str(r.body["eventSlug"]))
	if p.EventSlug != "" && !slices.Contains(p.Tags, p.EventSlug) && len(p.Tags) < 8 {
		p.Tags = append(p.Tags, p.EventSlug)
	}
	if photo != "" {
		if len(photo) > maxPhoto*4/3+4 {
			return failField(413, "That photo is too large.", "photo")
		}
		if _, err := s.rateLimit(ctx, "photo:"+m.ID, 30, 24*60, "You have posted a lot of photos today. Please try again tomorrow."); err != nil {
			return err
		}
	}
	told := []string{m.ID} // nobody hears about their own post, or twice about the same one
	parentAuthor := ""
	if to := str(r.body["replyTo"]); to != "" {
		parent, err := s.findPost(ctx, to)
		if err != nil {
			return err
		}
		p.ReplyTo, p.Kind, parentAuthor = parent.ID, "", parent.AuthorID
	}
	if photo != "" {
		address, err := s.saveImage(ctx, input{"data": photo})
		if err != nil {
			return err
		}
		p.Image, p.ImageAlt = address, r.body.text("photoAlt", 200)
	} else if p.Repo == nil {
		if rawURL := extractFirstPreviewableURL(text); rawURL != "" {
			pCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
			if preview, _ := s.fetchLinkPreview(pCtx, rawURL); preview != nil {
				p.Preview = preview
			}
			cancel()
		}
	}
	if p.ReplyTo != "" {
		if _, err := s.db.posts.UpdateOne(ctx, bson.M{"_id": p.ReplyTo}, bson.M{"$inc": bson.M{"replies": 1}}); err != nil {
			return err
		}
		if parent, err := s.findPost(ctx, p.ReplyTo); err == nil {
			s.recordSignal(ctx, m.ID, parent, "reply")
		}
		if parentAuthor != m.ID {
			told = append(told, parentAuthor)
			if err := s.notify(ctx, "", parentAuthor, "reply", m.ID, p.ID); err != nil {
				return err
			}
		}
	}
	if _, err := s.db.posts.InsertOne(ctx, p); err != nil {
		return err
	}
	s.aroundCache.del("public")
	s.cardCache.del(m.Handle)
	if len(p.Collaborators) > 0 {
		collabMembers, _ := find[member](ctx, s.db.members, bson.M{"handle": bson.M{"$in": p.Collaborators}, "blocked": false})
		for _, who := range collabMembers {
			if !slices.Contains(told, who.ID) {
				told = append(told, who.ID)
				_ = s.notify(ctx, "", who.ID, "collab", m.ID, p.ID)
			}
		}
	}
	if len(p.Tagged) > 0 {
		tagMembers, _ := find[member](ctx, s.db.members, bson.M{"handle": bson.M{"$in": p.Tagged}, "blocked": false})
		for _, who := range tagMembers {
			if !slices.Contains(told, who.ID) {
				told = append(told, who.ID)
				_ = s.notify(ctx, "", who.ID, "tag", m.ID, p.ID)
			}
		}
	}
	mentioned, err := find[member](ctx, s.db.members, bson.M{"handle": bson.M{"$in": unique(mentionShape, text, 8)}})
	if err != nil {
		return err
	}
	for _, who := range mentioned {
		if !slices.Contains(told, who.ID) {
			told = append(told, who.ID)
			if err := s.notify(ctx, "", who.ID, "mention", m.ID, p.ID); err != nil {
				return err
			}
		}
	}
	shaped, err := s.shapePosts(ctx, []post{p}, m)
	if err != nil || len(shaped) == 0 {
		return err
	}
	return r.json(201, object{"post": shaped[0]})
}

// removePost deletes a post and what hangs on it. Replies by others stay.
func (s *Server) removePost(ctx context.Context, p *post) error {
	done, err := s.db.posts.DeleteOne(ctx, bson.M{"_id": p.ID})
	if err != nil || done.DeletedCount == 0 {
		return err
	}
	if p.ReplyTo != "" {
		if _, err := s.db.posts.UpdateOne(ctx, bson.M{"_id": p.ReplyTo}, bson.M{"$inc": bson.M{"replies": -1}}); err != nil {
			return err
		}
	}
	for _, c := range []*mongo.Collection{s.db.likes, s.db.notifications, s.db.reports} {
		if _, err := c.DeleteMany(ctx, bson.M{"postId": p.ID}); err != nil {
			return err
		}
	}
	return s.deleteImage(ctx, p.Image)
}

func (s *Server) deleteOwnPost(r *request, m *member) error {
	p, err := s.findPost(r.Context(), r.id)
	if err != nil {
		return err
	}
	if p.AuthorID != m.ID {
		return fail(403, "You can only delete your own posts.")
	}
	if err := s.removePost(r.Context(), p); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) likePost(r *request, m *member) error {
	ctx := r.Context()
	p, err := s.findPost(ctx, r.id)
	if err != nil {
		return err
	}
	id := p.ID + ":" + m.ID
	change := 0
	if r.Method == "DELETE" {
		done, err := s.db.likes.DeleteOne(ctx, bson.M{"_id": id})
		if err != nil {
			return err
		}
		change = -int(done.DeletedCount)
	} else {
		_, err := s.db.likes.InsertOne(ctx, like{id, p.ID, m.ID})
		if err != nil && !mongo.IsDuplicateKeyError(err) {
			return err
		}
		if err == nil {
			change = 1
			s.recordSignal(ctx, m.ID, p, "like")
			if p.AuthorID != m.ID {
				if err := s.notify(ctx, "like:"+id, p.AuthorID, "like", m.ID, p.ID); err != nil {
					return err
				}
			}
		}
	}
	if change != 0 {
		if _, err := s.db.posts.UpdateOne(ctx, bson.M{"_id": p.ID}, bson.M{"$inc": bson.M{"likes": change}}); err != nil {
			return err
		}
	}
	return r.json(200, object{"likes": p.Likes + change, "liked": r.Method != "DELETE"})
}

func (s *Server) reportPost(r *request, m *member) error {
	ctx := r.Context()
	if _, err := s.rateLimit(ctx, "report:"+m.ID, 20, 60, "You have sent a lot of reports. Please try again later."); err != nil {
		return err
	}
	p, err := s.findPost(ctx, r.id)
	if err != nil {
		return err
	}
	_, err = s.db.reports.InsertOne(ctx, bson.M{
		"_id": p.ID + ":" + m.ID, "postId": p.ID, "memberId": m.ID, "reason": r.body.text("reason", 300), "createdAt": time.Now(),
	})
	if err != nil && !mongo.IsDuplicateKeyError(err) {
		return err
	}
	s.recordSignal(ctx, m.ID, p, "report")
	return r.json(201, object{"ok": true})
}

/* ── Search ── */

// search looks for people by name and for posts by any part of their text.
func (s *Server) search(r *request) error {
	ctx := r.Context()
	people, posts := []memberCard{}, []postJSON{}
	q := cut(trim(r.URL.Query().Get("q")), 60)
	if length(q) < 2 {
		return r.json(200, object{"people": people, "posts": posts})
	}
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	contains := func(v string) bson.Regex { return bson.Regex{Pattern: regexp.QuoteMeta(v), Options: "i"} }
	name := contains(strings.TrimPrefix(q, "@"))
	members, err := find[member](ctx, s.db.members, bson.M{"blocked": false, "$or": bson.A{bson.M{"handle": name}, bson.M{"name": name}}},
		options.Find().SetSort(bson.D{{Key: "handle", Value: 1}}).SetLimit(8))
	if err != nil {
		return err
	}
	for i := range members {
		people = append(people, members[i].card())
	}
	list, err := find[post](ctx, s.db.posts, bson.M{"hidden": false, "text": contains(q)},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(30))
	if err != nil {
		return err
	}
	if posts, err = s.shapePosts(ctx, list, viewer); err != nil {
		return err
	}
	return r.json(200, object{"people": people, "posts": posts})
}

/* ── People ── */

func (s *Server) memberByHandle(ctx context.Context, handle string) (*member, error) {
	var m member
	err := s.db.members.FindOne(ctx, bson.M{"handle": strings.ToLower(handle), "blocked": false}).Decode(&m)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, noMember)
	}
	return &m, err
}

func (s *Server) profile(r *request) error {
	ctx := r.Context()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	m, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		if isOfficialHandle(r.id) {
			followers, followed, err := s.officialFollows(ctx, viewer)
			if err != nil {
				return err
			}
			return r.json(200, object{"member": object{
				"attended": []object{}, "level": "Official", "earned": 0,
				"handle": officialHandle, "name": "Stackfolk", "avatar": "/apple-touch-icon.png",
				"bio": "The official builder network account. Mention @stackfolk to share what you shipped, collaborate on builds, or ask for feedback.",
				"stack": []string{"Go", "React", "MongoDB", "Community"}, "link": "https://www.stackfolk.org",
				"joined": "2026-01-01T00:00:00Z", "followers": followers, "following": 0, "followed": followed, "mine": false,
				"followsYou": false, "blocked": false, "city": "", "country": "",
				"role": "official", "headline": "Official Stackfolk Builder Network", "cover": "",
				"experience": []object{}, "education": []object{},
				"badges": []badge{{ID: "official", Name: "Official", Icon: "sparkles", For: "Verified Stackfolk account"}},
				"badge": &badge{ID: "official", Name: "Official", Icon: "sparkles", For: "Verified Stackfolk account"},
				"official": "org",
			}})
		}
		return err
	}
	followers, err := s.db.follows.CountDocuments(ctx, bson.M{"to": m.ID})
	if err != nil {
		return err
	}
	following, err := s.db.follows.CountDocuments(ctx, bson.M{"from": m.ID})
	if err != nil {
		return err
	}
	mine, followed, followsYou, blocked := viewer != nil && viewer.ID == m.ID, int64(0), int64(0), false
	if viewer != nil && !mine {
		if blocked, _, err = s.blocks(ctx, viewer.ID, m.ID); err != nil {
			return err
		}
		if followsYou, err = s.db.follows.CountDocuments(ctx, bson.M{"_id": m.ID + ":" + viewer.ID}); err != nil {
			return err
		}
		if followed, err = s.db.follows.CountDocuments(ctx, bson.M{"_id": viewer.ID + ":" + m.ID}); err != nil {
			return err
		}
	}
	attended := []object{}
	if m.ShowEvents {
		list, err := s.registrationsOf(ctx, m.ID)
		if err != nil {
			return err
		}
		for _, reg := range list {
			if reg.CheckedIn {
				attended = append(attended, object{"event": reg.Event, "page": reg.Page, "date": reg.Date, "city": reg.City, "country": reg.Country, "project": reg.Project})
			}
		}
	}
	level, _ := levelOf(m.Earned)
	return r.json(200, object{"member": object{
		"attended": attended, "level": level.Name, "earned": m.Earned,
		"handle": m.Handle, "name": m.Name, "avatar": m.Avatar, "bio": m.Bio, "stack": m.Stack, "link": m.Link,
		"joined": iso(&m.CreatedAt), "followers": followers, "following": following, "followed": followed > 0, "mine": mine,
		"followsYou": followsYou > 0, "blocked": blocked, "city": m.City, "country": m.Country,
		"role": m.Role, "headline": m.Headline, "cover": m.Cover, "experience": filled(m.Experience), "education": filled(m.Education),
		"badges": filled(m.Badges), "badge": m.wornBadge(), "founder": m.Founder, "official": officialTier(m.Handle),
	}})
}

func (s *Server) followMember(r *request, m *member) error {
	ctx := r.Context()
	to, err := s.followable(ctx, r.id)
	if err != nil {
		return err
	}
	if to.ID == m.ID {
		return fail(400, "You cannot follow yourself.")
	}
	if r.Method != "DELETE" {
		if mine, theirs, err := s.blocks(ctx, m.ID, to.ID); err != nil {
			return err
		} else if mine || theirs {
			return fail(403, "You cannot follow this person.")
		}
	}
	id := m.ID + ":" + to.ID
	if r.Method == "DELETE" {
		_, err = s.db.follows.DeleteOne(ctx, bson.M{"_id": id})
	} else if _, err = s.db.follows.InsertOne(ctx, follow{id, m.ID, to.ID}); err == nil && to.ID != officialID {
		err = s.notify(ctx, "follow:"+id, to.ID, "follow", m.ID, "")
	} else if mongo.IsDuplicateKeyError(err) {
		err = nil
	}
	if err != nil {
		return err
	}
	followers, err := s.db.follows.CountDocuments(ctx, bson.M{"to": to.ID})
	if err != nil {
		return err
	}
	return r.json(200, object{"followed": r.Method != "DELETE", "followers": followers})
}

// around is the side column: what people talk about this week, and who is new.
func (s *Server) around(r *request) error {
	ctx := r.Context()
	viewer, _ := s.viewer(r.Request)
	cached, hit := s.aroundCache.get("public")
	if !hit {
		cursor, err := s.db.posts.Aggregate(ctx, bson.A{
			bson.M{"$match": bson.M{"hidden": false, "createdAt": bson.M{"$gt": time.Now().AddDate(0, 0, -7)}}},
			bson.M{"$unwind": "$tags"},
			bson.M{"$group": bson.M{"_id": "$tags", "n": bson.M{"$sum": 1}}},
			bson.M{"$sort": bson.D{{Key: "n", Value: -1}, {Key: "_id", Value: 1}}},
			bson.M{"$limit": 8},
		})
		if err != nil {
			return err
		}
		tags := []struct {
			Tag   string `bson:"_id" json:"tag"`
			Posts int    `bson:"n" json:"posts"`
		}{}
		if err := cursor.All(ctx, &tags); err != nil {
			return err
		}
		list, err := find[member](ctx, s.db.members, bson.M{"blocked": false},
			options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(5))
		if err != nil {
			return err
		}
		people := make([]object, len(list))
		for i := range list {
			people[i] = object{"id": list[i].ID, "handle": list[i].Handle, "name": list[i].Name, "avatar": list[i].Avatar, "badge": list[i].wornBadge(), "founder": list[i].Founder}
		}
		online, err := s.db.members.CountDocuments(ctx, bson.M{"blocked": false, "seenAt": bson.M{"$gt": time.Now().Add(-onlineWithin)}})
		if err != nil {
			return err
		}
		cached = object{"tags": tags, "peopleRaw": people, "online": online}
		s.aroundCache.set("public", cached, 20*time.Second)
	}
	rawPeople, _ := cached["peopleRaw"].([]object)
	people := make([]object, 0, len(rawPeople))
	followed := map[string]bool{}
	if viewer != nil && len(rawPeople) > 0 {
		ids := make([]string, len(rawPeople))
		for i, p := range rawPeople {
			ids[i], _ = p["id"].(string)
		}
		fl, _ := find[follow](ctx, s.db.follows, bson.M{"from": viewer.ID, "to": bson.M{"$in": ids}})
		for _, f := range fl {
			followed[f.To] = true
		}
	}
	for _, p := range rawPeople {
		id, _ := p["id"].(string)
		if viewer != nil && id == viewer.ID {
			continue
		}
		people = append(people, object{
			"handle": p["handle"], "name": p["name"], "avatar": p["avatar"], "badge": p["badge"], "founder": p["founder"],
			"followed": followed[id],
		})
	}
	if viewer == nil {
		r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60")
	}
	return r.json(200, object{"tags": cached["tags"], "people": people, "online": cached["online"]})
}

/* ── Notifications ── */

type notification struct {
	ID        string    `bson:"_id"`
	MemberID  string    `bson:"memberId"` // who is told
	Kind      string    `bson:"kind"`     // reply, mention, like or follow
	ActorID   string    `bson:"actorId"`
	PostID    string    `bson:"postId"`
	Read      bool      `bson:"read"`
	CreatedAt time.Time `bson:"createdAt"`
}

// notify tells a member something. With an id it is told only once, however often it happens.
func (s *Server) notify(ctx context.Context, id, memberID, kind, actorID, postID string) error {
	if _, blocked, err := s.blocks(ctx, actorID, memberID); err != nil || blocked {
		return err
	}
	_, err := s.db.notifications.InsertOne(ctx, notification{or(id, newID()), memberID, kind, actorID, postID, false, time.Now()})
	if mongo.IsDuplicateKeyError(err) {
		return nil
	}
	return err
}

func (s *Server) notificationList(r *request, m *member) error {
	ctx := r.Context()
	list, err := find[notification](ctx, s.db.notifications, bson.M{"memberId": m.ID},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(50))
	if err != nil {
		return err
	}
	actorIDs, postIDs := make([]string, len(list)), make([]string, len(list))
	for i, n := range list {
		actorIDs[i], postIDs[i] = n.ActorID, n.PostID
	}
	actors, err := s.membersByID(ctx, actorIDs)
	if err != nil {
		return err
	}
	posts, err := find[post](ctx, s.db.posts, bson.M{"_id": bson.M{"$in": postIDs}, "hidden": false})
	if err != nil {
		return err
	}
	texts := map[string]string{}
	for _, p := range posts {
		texts[p.ID] = cut(p.Text, 140)
	}
	out := []object{}
	for _, n := range list {
		text, exists := texts[n.PostID]
		if a := actors[n.ActorID]; a != nil && !a.Blocked && (exists || n.PostID == "") {
			out = append(out, object{"id": n.ID, "kind": n.Kind, "actor": a.card(), "postId": n.PostID, "text": text,
				"read": n.Read, "createdAt": iso(&n.CreatedAt)})
		}
	}
	if _, err := s.db.notifications.UpdateMany(ctx, bson.M{"memberId": m.ID, "read": false}, bson.M{"$set": bson.M{"read": true}}); err != nil {
		return err
	}
	return r.json(200, object{"notifications": out})
}

/* ── For the team ── */

func (s *Server) moderation(r *request) error {
	ctx := r.Context()
	type report struct {
		PostID    string    `bson:"postId"`
		Reason    string    `bson:"reason"`
		CreatedAt time.Time `bson:"createdAt"`
	}
	reports, err := find[report](ctx, s.db.reports, bson.M{}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(300))
	if err != nil {
		return err
	}
	ids, reasons, count := []string{}, map[string][]string{}, map[string]int{}
	for _, rep := range reports {
		if !slices.Contains(ids, rep.PostID) {
			ids = append(ids, rep.PostID)
		}
		count[rep.PostID]++
		if rep.Reason != "" {
			reasons[rep.PostID] = append(reasons[rep.PostID], rep.Reason)
		}
	}
	posts, err := find[post](ctx, s.db.posts, bson.M{"_id": bson.M{"$in": ids}})
	if err != nil {
		return err
	}
	slices.SortFunc(posts, func(a, b post) int { return slices.Index(ids, a.ID) - slices.Index(ids, b.ID) })
	authorIDs := make([]string, len(posts))
	for i := range posts {
		authorIDs[i] = posts[i].AuthorID
	}
	authors, err := s.membersByID(ctx, authorIDs)
	if err != nil {
		return err
	}
	reported := []object{}
	for _, p := range posts {
		if a := authors[p.AuthorID]; a != nil {
			reported = append(reported, object{"id": p.ID, "text": p.Text, "image": p.Image, "author": a.card(), "authorId": a.ID, "blocked": a.Blocked,
				"reports": count[p.ID], "reasons": reasons[p.ID], "createdAt": iso(&p.CreatedAt)})
		}
	}

	filter := bson.M{}
	if v := cut(trim(str(r.URL.Query().Get("q"))), 100); v != "" {
		contains := bson.Regex{Pattern: regexp.QuoteMeta(strings.TrimPrefix(v, "@")), Options: "i"}
		filter["$or"] = bson.A{bson.M{"name": contains}, bson.M{"handle": contains}, bson.M{"email": contains}}
	}
	list, err := find[member](ctx, s.db.members, filter, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(50))
	if err != nil {
		return err
	}
	total, err := s.db.members.CountDocuments(ctx, filter)
	if err != nil {
		return err
	}
	ids = make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	cursor, err := s.db.registrations.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"memberId": bson.M{"$in": ids}}},
		bson.M{"$group": bson.M{"_id": "$memberId", "registered": bson.M{"$sum": 1}, "attended": countIf(bson.M{"$gt": bson.A{"$checkedInAt", nil}})}},
	})
	if err != nil {
		return err
	}
	var events []struct {
		ID         string `bson:"_id"`
		Registered int    `bson:"registered"`
		Attended   int    `bson:"attended"`
	}
	if err := cursor.All(ctx, &events); err != nil {
		return err
	}
	registered, attended := map[string]int{}, map[string]int{}
	for _, e := range events {
		registered[e.ID], attended[e.ID] = e.Registered, e.Attended
	}
	people := make([]object, len(list))
	for i, m := range list {
		people[i] = object{"id": m.ID, "handle": m.Handle, "name": m.Name, "avatar": m.Avatar, "email": m.Email,
			"blocked": m.Blocked, "createdAt": iso(&m.CreatedAt),
			"registered": registered[m.ID], "attended": attended[m.ID]}
	}
	chats, err := s.reportedChats(ctx)
	if err != nil {
		return err
	}
	return r.json(200, object{"reported": reported, "chats": chats, "members": people, "total": total})
}

func (s *Server) removeReportedPost(r *request) error {
	var p post
	err := s.db.posts.FindOne(r.Context(), bson.M{"_id": r.id}).Decode(&p)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return fail(404, noPost)
	}
	if err != nil {
		return err
	}
	if err := s.removePost(r.Context(), &p); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) dismissReports(r *request) error {
	if _, err := s.db.reports.DeleteMany(r.Context(), bson.M{"postId": r.id}); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

// blockMember signs someone out for good and hides their posts, or undoes that.
func (s *Server) blockMember(r *request) error {
	ctx, blocked := r.Context(), r.body.truthy("blocked")
	done, err := s.db.members.UpdateOne(ctx, bson.M{"_id": r.id}, bson.M{"$set": bson.M{"blocked": blocked}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(404, noMember)
	}
	if _, err := s.db.posts.UpdateMany(ctx, bson.M{"authorId": r.id}, bson.M{"$set": bson.M{"hidden": blocked}}); err != nil {
		return err
	}
	if blocked {
		// Their communities go too. The team can approve one again by hand.
		own, err := find[community](ctx, s.db.communities, bson.M{"ownerId": r.id, "status": "approved"})
		if err != nil {
			return err
		}
		for _, c := range own {
			if _, err := s.db.communities.UpdateOne(ctx, bson.M{"_id": c.ID}, bson.M{"$set": bson.M{"status": "suspended"}}); err != nil {
				return err
			}
			if err := s.suspendEvents(ctx, c.ID, true); err != nil {
				return err
			}
		}
		if _, err := s.db.sessions.DeleteMany(ctx, bson.M{"memberId": r.id}); err != nil {
			return err
		}
	}
	return r.json(200, object{"blocked": blocked})
}

// resetMemberPassword makes a new password for someone who forgot theirs. The team passes it on.
func (s *Server) resetMemberPassword(r *request) error {
	n, err := s.db.members.CountDocuments(r.Context(), bson.M{"_id": r.id})
	if err != nil {
		return err
	}
	if n == 0 {
		return fail(404, noMember)
	}
	a, err := newCode()
	if err != nil {
		return err
	}
	b, err := newCode()
	if err != nil {
		return err
	}
	password := a[3:] + "-" + b[3:]
	if err := s.setPassword(r.Context(), r.id, password); err != nil {
		return err
	}
	return r.json(200, object{"password": password})
}
