package api

import (
	"compress/gzip"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

const solveBonusCoins = 25

/* ── Small in-memory TTL cache for hot read endpoints ── */

type cacheEntry[T any] struct {
	val     T
	expires time.Time
}

type ttlCache[T any] struct {
	mu    sync.RWMutex
	items map[string]cacheEntry[T]
}

func (c *ttlCache[T]) get(key string) (T, bool) {
	c.mu.RLock()
	e, ok := c.items[key]
	c.mu.RUnlock()
	if !ok || time.Now().After(e.expires) {
		var zero T
		return zero, false
	}
	return e.val, true
}

func (c *ttlCache[T]) set(key string, val T, ttl time.Duration) {
	c.mu.Lock()
	if c.items == nil {
		c.items = map[string]cacheEntry[T]{}
	}
	if len(c.items) > 512 {
		now := time.Now()
		for k, v := range c.items {
			if now.After(v.expires) {
				delete(c.items, k)
			}
		}
	}
	c.items[key] = cacheEntry[T]{val: val, expires: time.Now().Add(ttl)}
	c.mu.Unlock()
}

func (c *ttlCache[T]) del(key string) {
	c.mu.Lock()
	delete(c.items, key)
	c.mu.Unlock()
}

/* ── Gzip compression middleware (skips SSE and binary images) ── */

var gzipPool = sync.Pool{New: func() any {
	w, _ := gzip.NewWriterLevel(nil, gzip.DefaultCompression)
	return w
}}

type gzipWriter struct {
	http.ResponseWriter
	gz          *gzip.Writer
	wroteHeader bool
	compressed  bool
}

func (g *gzipWriter) shouldCompress() bool {
	ct := g.Header().Get("Content-Type")
	if strings.Contains(ct, "text/event-stream") || strings.HasPrefix(ct, "image/") {
		return false
	}
	return strings.Contains(ct, "json") || strings.Contains(ct, "text/") || strings.Contains(ct, "csv")
}

func (g *gzipWriter) WriteHeader(code int) {
	if g.wroteHeader {
		return
	}
	g.wroteHeader = true
	if code != http.StatusNoContent && code != http.StatusNotModified && g.shouldCompress() {
		g.compressed = true
		g.Header().Del("Content-Length")
		g.Header().Set("Content-Encoding", "gzip")
		g.Header().Add("Vary", "Accept-Encoding")
		g.gz.Reset(g.ResponseWriter)
	}
	g.ResponseWriter.WriteHeader(code)
}

func (g *gzipWriter) Write(p []byte) (int, error) {
	if !g.wroteHeader {
		g.WriteHeader(http.StatusOK)
	}
	if g.compressed {
		return g.gz.Write(p)
	}
	return g.ResponseWriter.Write(p)
}

func (g *gzipWriter) Flush() {
	if g.compressed {
		_ = g.gz.Flush()
	}
	if f, ok := g.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (g *gzipWriter) Close() {
	if g.compressed {
		_ = g.gz.Close()
		g.gz.Reset(nil)
		gzipPool.Put(g.gz)
	}
}

/* ── Structured post metadata & GitHub types ── */

type repoMeta struct {
	Owner       string `bson:"owner" json:"owner"`
	Name        string `bson:"name" json:"name"`
	URL         string `bson:"url" json:"url"`
	Description string `bson:"description,omitempty" json:"description,omitempty"`
	Stars       int    `bson:"stars" json:"stars"`
	Language    string `bson:"language,omitempty" json:"language,omitempty"`
	Commit      string `bson:"commit,omitempty" json:"commit,omitempty"`
	UpdatedAt   string `bson:"updatedAt,omitempty" json:"updatedAt,omitempty"`
}

type githubCommit struct {
	Repo    string `bson:"repo" json:"repo"`
	Message string `bson:"message" json:"message"`
	URL     string `bson:"url" json:"url"`
	At      string `bson:"at" json:"at"`
}

type githubInfo struct {
	Username           string        `json:"username"`
	SyncedAt           *string       `json:"syncedAt,omitempty"`
	CommitDays         int           `json:"commitDays"`
	TotalContributions int           `json:"totalContributions"`
	LatestCommit       *githubCommit `json:"latestCommit,omitempty"`
}

var (
	ghDayCellRe   = regexp.MustCompile(`<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"[^>]*data-level="(\d)"`)
	ghDayAltRe    = regexp.MustCompile(`<td[^>]*id="([^"]+)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"`)
	ghTooltipRe   = regexp.MustCompile(`<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)</tool-tip>`)
	ghCountLeadRe = regexp.MustCompile(`^(\d[\d,]*)\s+contribution`)
	ghTotalYearRe = regexp.MustCompile(`([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year`)
)

var (
	ghRepoPath = regexp.MustCompile(`^/([A-Za-z0-9_.-]{1,39})/([A-Za-z0-9_.-]{1,100})(?:\.git)?/?$`)
	ghUserRe   = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$`)
	ghHTTP     = &http.Client{Timeout: 4 * time.Second}
)

func cleanStringList(v any, maxItems, maxLen int) []string {
	list, ok := v.([]any)
	if !ok {
		return nil
	}
	out := []string{}
	for _, raw := range list {
		item := cut(trim(str(raw)), maxLen)
		if item == "" {
			continue
		}
		dup := false
		for _, existing := range out {
			if strings.EqualFold(existing, item) {
				dup = true
				break
			}
		}
		if !dup && len(out) < maxItems {
			out = append(out, item)
		}
	}
	return out
}

func readSafeHTTPS(raw string) string {
	raw = trim(raw)
	if raw == "" || len(raw) > 400 {
		return ""
	}
	if !strings.HasPrefix(strings.ToLower(raw), "https://") && !strings.HasPrefix(strings.ToLower(raw), "http://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") {
		return ""
	}
	return u.String()
}

func parseGitHubRepo(raw string) (owner, repo, canonical string, ok bool) {
	safe := readSafeHTTPS(raw)
	if safe == "" {
		return "", "", "", false
	}
	u, err := url.Parse(safe)
	if err != nil || !strings.EqualFold(u.Host, "github.com") {
		return "", "", "", false
	}
	m := ghRepoPath.FindStringSubmatch(u.Path)
	if m == nil {
		return "", "", "", false
	}
	owner, repo = m[1], strings.TrimSuffix(m[2], ".git")
	return owner, repo, fmt.Sprintf("https://github.com/%s/%s", owner, repo), true
}

func (s *Server) ghGetJSON(ctx context.Context, apiURL string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, apiURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Stackfolk-Builder-Network/1.0")
	resp, err := ghHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("github status %d", resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func (s *Server) fetchGitHubRepo(ctx context.Context, rawURL string) (*repoMeta, error) {
	owner, repo, canonical, ok := parseGitHubRepo(rawURL)
	if !ok {
		return nil, fail(400, "Use a valid GitHub repository URL (https://github.com/owner/repo).")
	}
	key := strings.ToLower(owner + "/" + repo)
	if cached, hit := s.repoCache.get(key); hit && cached != nil {
		return cached, nil
	}
	var gh struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Stars       int    `json:"stargazers_count"`
		Language    string `json:"language"`
		PushedAt    string `json:"pushed_at"`
		Owner       struct {
			Login string `json:"login"`
		} `json:"owner"`
	}
	if err := s.ghGetJSON(ctx, fmt.Sprintf("https://api.github.com/repos/%s/%s", url.PathEscape(owner), url.PathEscape(repo)), &gh); err != nil {
		return nil, err
	}
	meta := &repoMeta{
		Owner:       or(gh.Owner.Login, owner),
		Name:        or(gh.Name, repo),
		URL:         canonical,
		Description: cut(trim(gh.Description), 140),
		Stars:       gh.Stars,
		Language:    gh.Language,
		UpdatedAt:   gh.PushedAt,
	}
	var commits []struct {
		Commit struct {
			Message string `json:"message"`
		} `json:"commit"`
	}
	if err := s.ghGetJSON(ctx, fmt.Sprintf("https://api.github.com/repos/%s/%s/commits?per_page=1", url.PathEscape(owner), url.PathEscape(repo)), &commits); err == nil && len(commits) > 0 {
		line, _, _ := strings.Cut(trim(commits[0].Commit.Message), "\n")
		meta.Commit = cut(line, 100)
	}
	s.repoCache.set(key, meta, 15*time.Minute)
	return meta, nil
}

func (s *Server) githubRepoPreview(r *request) error {
	raw := r.URL.Query().Get("url")
	meta, err := s.fetchGitHubRepo(r.Context(), raw)
	if err != nil {
		var known *httpError
		if errors.As(err, &known) {
			return err
		}
		owner, repo, canonical, ok := parseGitHubRepo(raw)
		if !ok {
			return fail(400, "Use a valid GitHub repository URL.")
		}
		return r.json(200, object{"repo": &repoMeta{Owner: owner, Name: repo, URL: canonical}})
	}
	r.w.Header().Set("Cache-Control", "public, max-age=300, s-maxage=900")
	return r.json(200, object{"repo": meta})
}

/* ── Question "Mark as Solved" (+25 bonus coins to solver) ── */

func (s *Server) solveQuestion(r *request, m *member) error {
	ctx := r.Context()
	p, err := s.findPost(ctx, r.id)
	if err != nil {
		return err
	}
	if p.Kind != "question" {
		return fail(400, "Only questions can be marked as solved.")
	}
	if p.AuthorID != m.ID {
		return fail(403, "Only the author can mark a reply as solved.")
	}
	replyID := trim(str(r.body["replyId"]))
	if replyID == "" {
		if _, err := s.db.posts.UpdateOne(ctx, bson.M{"_id": p.ID}, bson.M{"$unset": bson.M{"solvedReplyId": ""}}); err != nil {
			return err
		}
		return r.json(200, object{"solvedReplyId": "", "awarded": 0})
	}
	reply, err := s.findPost(ctx, replyID)
	if err != nil {
		return err
	}
	if reply.ReplyTo != p.ID {
		return fail(400, "That reply does not belong to this question.")
	}
	if _, err := s.db.posts.UpdateOne(ctx, bson.M{"_id": p.ID}, bson.M{"$set": bson.M{"solvedReplyId": reply.ID}}); err != nil {
		return err
	}
	awarded := 0
	if reply.AuthorID != m.ID {
		points := solveBonusCoins
		if p.Bounty > points {
			points = p.Bounty
		}
		entry := coinEntry{
			ID:        "solve:" + p.ID,
			MemberID:  reply.AuthorID,
			Amount:    points,
			Reason:    "Solved a question in the feed",
			CreatedAt: time.Now(),
		}
		_, err := s.db.coins.InsertOne(ctx, entry)
		if err == nil {
			awarded = points
			if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": reply.AuthorID}, bson.M{"$inc": bson.M{"coins": points, "earned": points}}); err != nil {
				return err
			}
			s.grantDebuggerBadge(ctx, reply.AuthorID)
			_ = s.notify(ctx, "solve:"+p.ID, reply.AuthorID, "reply", m.ID, reply.ID)
		} else if !mongo.IsDuplicateKeyError(err) {
			return err
		}
	}
	return r.json(200, object{"solvedReplyId": reply.ID, "awarded": awarded})
}

/* ── GitHub-synced streaks ── */

func (s *Server) fetchGitHubContributions(ctx context.Context, username string) ([]activeDay, int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("https://github.com/users/%s/contributions", url.PathEscape(username)), nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; Stackfolk-Builder-Network/1.0)")
	req.Header.Set("X-Requested-With", "XMLHttpRequest")
	resp, err := ghHTTP.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, 0, fmt.Errorf("github contributions status %d", resp.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1024*1024))
	if err != nil {
		return nil, 0, err
	}
	html := string(raw)

	// Map tooltip element id -> exact contribution count
	countsByID := map[string]int{}
	for _, m := range ghTooltipRe.FindAllStringSubmatch(html, -1) {
		id, text := m[1], strings.TrimSpace(m[2])
		if cm := ghCountLeadRe.FindStringSubmatch(text); cm != nil {
			n, _ := strconv.Atoi(strings.ReplaceAll(cm[1], ",", ""))
			countsByID[id] = n
		}
	}

	byDate := map[string]int{}
	total := 0
	collect := func(date, id, lvlStr string) {
		lvl, _ := strconv.Atoi(lvlStr)
		n := countsByID[id]
		if n == 0 && lvl > 0 {
			n = lvl
		}
		if n > 0 {
			byDate[date] = n
			total += n
		}
	}
	for _, m := range ghDayCellRe.FindAllStringSubmatch(html, -1) {
		collect(m[1], m[2], m[3])
	}
	if len(byDate) == 0 {
		for _, m := range ghDayAltRe.FindAllStringSubmatch(html, -1) {
			collect(m[2], m[1], m[3])
		}
	}
	if hm := ghTotalYearRe.FindStringSubmatch(html); hm != nil {
		if parsed, err := strconv.Atoi(strings.ReplaceAll(hm[1], ",", "")); err == nil && parsed > total {
			total = parsed
		}
	}

	days := make([]activeDay, 0, len(byDate))
	for d, n := range byDate {
		days = append(days, activeDay{Day: d, Posts: n})
	}
	sort.Slice(days, func(i, j int) bool { return days[i].Day < days[j].Day })
	return days, total, nil
}

func (s *Server) fetchGitHubActivity(ctx context.Context, username string) ([]activeDay, int, *githubCommit, error) {
	days, total, contribErr := s.fetchGitHubContributions(ctx, username)
	var latest *githubCommit

	// Grab the latest push/PR for the 1-click "Draft from commit" button
	var events []struct {
		Type      string    `json:"type"`
		CreatedAt time.Time `json:"created_at"`
		Repo      struct {
			Name string `json:"name"`
		} `json:"repo"`
		Payload struct {
			Action  string `json:"action"`
			Commits []struct {
				Message string `json:"message"`
				SHA     string `json:"sha"`
			} `json:"commits"`
			PullRequest struct {
				Title   string `json:"title"`
				HTMLURL string `json:"html_url"`
			} `json:"pull_request"`
		} `json:"payload"`
	}
	apiURL := fmt.Sprintf("https://api.github.com/users/%s/events/public?per_page=25", url.PathEscape(username))
	evErr := s.ghGetJSON(ctx, apiURL, &events)
	if evErr == nil {
		evCounts := map[string]int{}
		for _, ev := range events {
			if ev.Type != "PushEvent" && ev.Type != "PullRequestEvent" {
				continue
			}
			if ev.Type == "PullRequestEvent" && ev.Payload.Action != "opened" && ev.Payload.Action != "closed" {
				continue
			}
			if contribErr != nil {
				day := ev.CreatedAt.In(ist).Format(dayShape)
				n := 1
				if ev.Type == "PushEvent" && len(ev.Payload.Commits) > 0 {
					n = len(ev.Payload.Commits)
				}
				evCounts[day] += n
			}
			if latest == nil {
				if ev.Type == "PushEvent" && len(ev.Payload.Commits) > 0 {
					c := ev.Payload.Commits[len(ev.Payload.Commits)-1]
					msg, _, _ := strings.Cut(trim(c.Message), "\n")
					latest = &githubCommit{
						Repo:    ev.Repo.Name,
						Message: cut(msg, 120),
						URL:     fmt.Sprintf("https://github.com/%s", ev.Repo.Name),
						At:      ev.CreatedAt.UTC().Format(time.RFC3339),
					}
				} else if ev.Type == "PullRequestEvent" && ev.Payload.PullRequest.Title != "" {
					latest = &githubCommit{
						Repo:    ev.Repo.Name,
						Message: cut(ev.Payload.PullRequest.Title, 120),
						URL:     ev.Payload.PullRequest.HTMLURL,
						At:      ev.CreatedAt.UTC().Format(time.RFC3339),
					}
				}
			}
		}
		if contribErr != nil {
			for d, n := range evCounts {
				days = append(days, activeDay{Day: d, Posts: n})
				total += n
			}
			sort.Slice(days, func(i, j int) bool { return days[i].Day < days[j].Day })
		}
	}

	if contribErr != nil && evErr != nil {
		return nil, 0, nil, contribErr
	}
	return days, total, latest, nil
}

func (s *Server) connectGitHub(r *request, m *member) error {
	ctx := r.Context()
	username := strings.TrimPrefix(trim(str(r.body["username"])), "@")
	if strings.Contains(username, "github.com/") {
		if u, err := url.Parse(readSafeHTTPS(username)); err == nil {
			parts := strings.Split(strings.Trim(u.Path, "/"), "/")
			if len(parts) > 0 {
				username = parts[0]
			}
		}
	}
	if username == "" {
		_, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$unset": bson.M{"github": "", "githubDays": "", "githubTotal": "", "githubCommit": "", "githubSyncedAt": ""}})
		if err != nil {
			return err
		}
		m.GitHub, m.GitHubDays, m.GitHubTotal, m.GitHubCommit, m.GitHubSyncedAt = "", nil, 0, nil, nil
		s.cardCache.del(m.Handle)
		return r.json(200, object{"user": m.own(), "github": nil})
	}
	if !ghUserRe.MatchString(username) {
		return failField(400, "Enter a valid GitHub username.", "username")
	}
	days, total, latest, err := s.fetchGitHubActivity(ctx, username)
	if err != nil {
		return failField(502, "Could not reach GitHub for @"+username+". Check the username and try again.", "username")
	}
	now := time.Now()
	_, err = s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{
		"github": username, "githubDays": days, "githubTotal": total, "githubCommit": latest, "githubSyncedAt": now,
	}})
	if err != nil {
		return err
	}
	m.GitHub, m.GitHubDays, m.GitHubTotal, m.GitHubCommit, m.GitHubSyncedAt = username, days, total, latest, &now
	s.cardCache.del(m.Handle)
	return r.json(200, object{"user": m.own(), "github": &githubInfo{
		Username: username, SyncedAt: iso(&now), CommitDays: len(days), TotalContributions: total, LatestCommit: latest,
	}})
}

func (s *Server) syncGitHub(r *request, m *member) error {
	if m.GitHub == "" {
		return fail(400, "Connect a GitHub account first.")
	}
	if _, err := s.rateLimit(r.Context(), "ghsync:"+m.ID, 12, 60, "GitHub was synced recently. Try again in a bit."); err != nil {
		return err
	}
	days, total, latest, err := s.fetchGitHubActivity(r.Context(), m.GitHub)
	if err != nil {
		return fail(502, "Could not refresh GitHub right now. Please try again shortly.")
	}
	now := time.Now()
	if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{
		"githubDays": days, "githubTotal": total, "githubCommit": latest, "githubSyncedAt": now,
	}}); err != nil {
		return err
	}
	s.cardCache.del(m.Handle)
	return r.json(200, object{"github": &githubInfo{
		Username: m.GitHub, SyncedAt: iso(&now), CommitDays: len(days), TotalContributions: total, LatestCommit: latest,
	}})
}

func mergeDays(postDays, ghDays []activeDay) []activeDay {
	if len(ghDays) == 0 {
		return postDays
	}
	m := map[string]int{}
	for _, d := range postDays {
		m[d.Day] += d.Posts
	}
	for _, d := range ghDays {
		m[d.Day] += d.Posts
	}
	out := make([]activeDay, 0, len(m))
	for d, n := range m {
		out = append(out, activeDay{Day: d, Posts: n})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Day < out[j].Day })
	return out
}

func (s *Server) computeStreak(ctx context.Context, m *member) (current, longest, total int, days []activeDay, err error) {
	cursor, err := s.db.posts.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"authorId": m.ID}},
		bson.M{"$group": bson.M{
			"_id": bson.M{"$dateToString": bson.M{"date": "$createdAt", "format": "%Y-%m-%d", "timezone": "+05:30"}},
			"n":   bson.M{"$sum": 1},
		}},
		bson.M{"$sort": bson.M{"_id": 1}},
	})
	if err != nil {
		return 0, 0, 0, nil, err
	}
	postDays := []activeDay{}
	if err := cursor.All(ctx, &postDays); err != nil {
		return 0, 0, 0, nil, err
	}
	days = mergeDays(postDays, m.GitHubDays)
	current, longest = streaks(days, time.Now())
	return current, longest, len(days), days, nil
}

/* ── Builder Hover Card (cached 20s) ── */

func (s *Server) memberHoverCard(r *request) error {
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
			return r.json(200, object{"card": object{
				"handle": officialHandle, "name": "Stackfolk", "avatar": "/apple-touch-icon.png",
				"badge": &badge{ID: "official", Name: "Official", Icon: "sparkles", For: "Verified Stackfolk account"},
				"official": "org",
				"headline": "Official Stackfolk Builder Network",
				"topStack": []string{"Go", "React", "MongoDB"},
				"activeProject": "Building the social network for builders",
				"streak": 365, "followers": followers, "level": "Official",
				"mine": false, "followed": followed, "followsYou": false,
			}})
		}
		return err
	}
	card, hit := s.cardCache.get(m.Handle)
	if !hit {
		current, _, _, _, err := s.computeStreak(ctx, m)
		if err != nil {
			return err
		}
		followers, err := s.db.follows.CountDocuments(ctx, bson.M{"to": m.ID})
		if err != nil {
			return err
		}
		var latest post
		activeProject := ""
		err = s.db.posts.FindOne(ctx, bson.M{"authorId": m.ID, "hidden": false, "kind": "shipped"},
			options.FindOne().SetSort(bson.D{{Key: "createdAt", Value: -1}})).Decode(&latest)
		if err == nil {
			if latest.Repo != nil {
				activeProject = latest.Repo.Owner + "/" + latest.Repo.Name
			} else {
				line, _, _ := strings.Cut(trim(latest.Text), "\n")
				activeProject = cut(line, 64)
			}
		}
		if activeProject == "" && m.Headline != "" {
			activeProject = cut(m.Headline, 64)
		}
		topStack := m.Stack
		if len(topStack) > 3 {
			topStack = topStack[:3]
		}
		if topStack == nil {
			topStack = []string{}
		}
		level, _ := levelOf(m.Earned)
		card = object{
			"handle": m.Handle, "name": m.Name, "avatar": m.Avatar, "badge": m.wornBadge(),
			"headline": m.Headline, "topStack": topStack, "activeProject": activeProject,
			"streak": current, "followers": followers, "level": level.Name, "github": m.GitHub, "founder": m.Founder, "official": officialTier(m.Handle),
		}
		s.cardCache.set(m.Handle, card, 20*time.Second)
	}
	out := object{}
	for k, v := range card {
		out[k] = v
	}
	mine := viewer != nil && viewer.ID == m.ID
	followed, followsYou := false, false
	if viewer != nil && !mine {
		n, _ := s.db.follows.CountDocuments(ctx, bson.M{"_id": viewer.ID + ":" + m.ID})
		followed = n > 0
		n2, _ := s.db.follows.CountDocuments(ctx, bson.M{"_id": m.ID + ":" + viewer.ID})
		followsYou = n2 > 0
	}
	out["mine"] = mine
	out["followed"] = followed
	out["followsYou"] = followsYou
	return r.json(200, object{"card": out})
}

/* ── Dedicated Event Hub Workspace ── */

type hubDetails struct {
	PrizePool string   `json:"prizePool"`
	Rules     []string `json:"rules"`
	Prizes    []object `json:"prizes"`
	Tracks    []string `json:"tracks"`
	Timeline  []object `json:"timeline"`
}

func curatedHub(slug string) hubDetails {
	if slug == "appstorm" {
		return hubDetails{
			PrizePool: "$2,500",
			Rules: []string{
				"Teams of 1–4 builders. Solo hackers welcome.",
				"Build a Flutter/Dart app and ship a working build or demo link before 7 Jan 2027, 23:59 IST.",
				"All core code must be written during the sprint window (1–7 Jan 2027). Open-source packages are allowed.",
				"Submit a public GitHub repo, a 2-minute demo video (Loom/YouTube), and a short pitch.",
			},
			Prizes: []object{
				{"place": "1st Place", "reward": "$1,200 + Winner Medal + Featured Showcase"},
				{"place": "2nd Place", "reward": "$750 + Finalist Medal"},
				{"place": "3rd Place", "reward": "$350 + Builder Credit"},
				{"place": "Best UI / Craft", "reward": "$200 + Trazo Swag Pack"},
			},
			Tracks: []string{"Flutter Mobile", "Cross-Platform", "AI + Flutter", "Open Innovation"},
			Timeline: []object{
				{"date": "1 Jan 2027", "label": "Kickoff & team lock"},
				{"date": "4 Jan 2027", "label": "Mid-sprint check-in & WIP demos"},
				{"date": "7 Jan 2027", "label": "Final submissions close (23:59 IST)"},
				{"date": "10 Jan 2027", "label": "Winners announced"},
			},
		}
	}
	return hubDetails{
		PrizePool: "",
		Rules: []string{
			"Share progress updates and demo links inside this event hub.",
			"Use Looking for team posts with your needed roles to recruit fast.",
			"Keep builds original and link your public repository for submission.",
		},
		Prizes:   []object{},
		Tracks:   []string{"Build", "Design", "Open Innovation"},
		Timeline: []object{},
	}
}

func (s *Server) eventHub(r *request) error {
	ctx := r.Context()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	slug := r.id
	var ev event
	err = s.db.events.FindOne(ctx, bson.M{"slug": slug, "published": true}).Decode(&ev)
	var evJSON any
	if err == nil {
		evJSON = ev.public()
	} else if !errors.Is(err, mongo.ErrNoDocuments) {
		return err
	}
	// Query posts scoped to this hub (eventSlug match or tagged with the slug)
	postFilter := bson.M{
		"hidden":  false,
		"replyTo": "",
		"$or":     bson.A{bson.M{"eventSlug": slug}, bson.M{"tags": slug}},
	}
	postList, err := find[post](ctx, s.db.posts, postFilter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(30))
	if err != nil {
		return err
	}
	teamFilter := bson.M{
		"hidden":  false,
		"replyTo": "",
		"kind":    "team",
		"$or":     bson.A{bson.M{"eventSlug": slug}, bson.M{"tags": slug}},
	}
	teamList, err := find[post](ctx, s.db.posts, teamFilter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(30))
	if err != nil {
		return err
	}
	posts, err := s.shapePosts(ctx, postList, viewer)
	if err != nil {
		return err
	}
	teams, err := s.shapePosts(ctx, teamList, viewer)
	if err != nil {
		return err
	}
	var reg object
	if viewer != nil && ev.ID != "" {
		var found registration
		if err := s.db.registrations.FindOne(ctx, bson.M{"eventId": ev.ID, "memberId": viewer.ID}).Decode(&found); err == nil {
			reg = object{"id": found.ID, "status": found.Status, "code": found.Code, "project": found.Project}
		}
	}
	var participants int64
	if ev.ID != "" {
		participants, _ = s.db.registrations.CountDocuments(ctx, bson.M{"eventId": ev.ID, "status": bson.M{"$ne": "cancelled"}})
	}
	return r.json(200, object{
		"slug":         slug,
		"event":        evJSON,
		"details":      curatedHub(slug),
		"participants": participants,
		"posts":        posts,
		"teams":        teams,
		"registration": reg,
	})
}

func (s *Server) cleanEventSlug(v string) string {
	v = strings.ToLower(trim(v))
	if v == "" || len(v) > 80 {
		return ""
	}
	return v
}

func cleanAllowedRoles(v any) []string {
	list := cleanStringList(v, 6, 24)
	if len(list) == 0 {
		return nil
	}
	slices.SortFunc(list, func(a, b string) int { return strings.Compare(strings.ToLower(a), strings.ToLower(b)) })
	return list
}
