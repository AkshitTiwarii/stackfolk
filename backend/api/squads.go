package api

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

/* ── Verified Proof-of-Ship (GitHub PR, commit, npm release, or repo) ── */

type shipProof struct {
	Kind      string `bson:"kind" json:"kind"` // pr, commit, npm, repo
	Label     string `bson:"label" json:"label"`
	Repo      string `bson:"repo,omitempty" json:"repo,omitempty"`
	Title     string `bson:"title,omitempty" json:"title,omitempty"`
	URL       string `bson:"url" json:"url"`
	Additions int    `bson:"additions,omitempty" json:"additions,omitempty"`
	Deletions int    `bson:"deletions,omitempty" json:"deletions,omitempty"`
	Status    string `bson:"status,omitempty" json:"status,omitempty"` // merged, open, closed, released, verified
	At        string `bson:"at,omitempty" json:"at,omitempty"`
}

var (
	ghPRPath     = regexp.MustCompile(`^/([A-Za-z0-9_.-]{1,39})/([A-Za-z0-9_.-]{1,100})/pull/(\d+)/?$`)
	ghCommitPath = regexp.MustCompile(`^/([A-Za-z0-9_.-]{1,39})/([A-Za-z0-9_.-]{1,100})/commit/([0-9a-fA-F]{7,40})/?$`)
	npmPkgPath   = regexp.MustCompile(`^/package/(@?[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)?)/?$`)
	projSlugRe   = regexp.MustCompile(`[^a-z0-9]+`)
)

func slugifyProject(name string) string {
	s := strings.Trim(projSlugRe.ReplaceAllString(strings.ToLower(trim(name)), "-"), "-")
	if len(s) > 48 {
		s = strings.TrimRight(s[:48], "-")
	}
	return s
}

func (s *Server) fetchShipProof(ctx context.Context, rawURL string) (*shipProof, error) {
	safe := readSafeHTTPS(rawURL)
	if safe == "" {
		return nil, fail(400, "Enter a valid GitHub PR, commit, repo, or npm URL.")
	}
	u, err := url.Parse(safe)
	if err != nil {
		return nil, fail(400, "Invalid proof URL.")
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	key := "proof:" + strings.ToLower(safe)
	if cached, hit := s.previewCache.get(key); hit && cached != nil {
		return &shipProof{
			Kind:      str(cached["kind"]),
			Label:     str(cached["label"]),
			Repo:      str(cached["repo"]),
			Title:     str(cached["title"]),
			URL:       str(cached["url"]),
			Additions: int(toFloat(cached["additions"])),
			Deletions: int(toFloat(cached["deletions"])),
			Status:    str(cached["status"]),
			At:        str(cached["at"]),
		}, nil
	}

	var out *shipProof
	if host == "github.com" {
		if m := ghPRPath.FindStringSubmatch(u.Path); m != nil {
			owner, repo, num := m[1], m[2], m[3]
			var pr struct {
				Title     string `json:"title"`
				State     string `json:"state"`
				Merged    bool   `json:"merged"`
				MergedAt  string `json:"merged_at"`
				UpdatedAt string `json:"updated_at"`
				Additions int    `json:"additions"`
				Deletions int    `json:"deletions"`
				HTMLURL   string `json:"html_url"`
			}
			if err := s.ghGetJSON(ctx, fmt.Sprintf("https://api.github.com/repos/%s/%s/pulls/%s", url.PathEscape(owner), url.PathEscape(repo), num), &pr); err == nil {
				status := pr.State
				at := pr.UpdatedAt
				if pr.Merged {
					status = "merged"
					at = pr.MergedAt
				}
				out = &shipProof{
					Kind:      "pr",
					Label:     fmt.Sprintf("PR #%s", num),
					Repo:      owner + "/" + repo,
					Title:     cut(trim(pr.Title), 100),
					URL:       or(pr.HTMLURL, safe),
					Additions: pr.Additions,
					Deletions: pr.Deletions,
					Status:    status,
					At:        at,
				}
			}
		} else if m := ghCommitPath.FindStringSubmatch(u.Path); m != nil {
			owner, repo, sha := m[1], m[2], m[3]
			var cm struct {
				SHA    string `json:"sha"`
				Commit struct {
					Message string `json:"message"`
					Author  struct {
						Date string `json:"date"`
					} `json:"author"`
				} `json:"commit"`
				Stats struct {
					Additions int `json:"additions"`
					Deletions int `json:"deletions"`
				} `json:"stats"`
				HTMLURL string `json:"html_url"`
			}
			if err := s.ghGetJSON(ctx, fmt.Sprintf("https://api.github.com/repos/%s/%s/commits/%s", url.PathEscape(owner), url.PathEscape(repo), sha), &cm); err == nil {
				line, _, _ := strings.Cut(trim(cm.Commit.Message), "\n")
				short := sha
				if len(short) > 7 {
					short = short[:7]
				}
				out = &shipProof{
					Kind:      "commit",
					Label:     short,
					Repo:      owner + "/" + repo,
					Title:     cut(line, 100),
					URL:       or(cm.HTMLURL, safe),
					Additions: cm.Stats.Additions,
					Deletions: cm.Stats.Deletions,
					Status:    "verified",
					At:        cm.Commit.Author.Date,
				}
			}
		} else if _, _, canonical, ok := parseGitHubRepo(safe); ok {
			if meta, err := s.fetchGitHubRepo(ctx, canonical); err == nil && meta != nil {
				out = &shipProof{
					Kind:   "repo",
					Label:  fmt.Sprintf("★ %d", meta.Stars),
					Repo:   meta.Owner + "/" + meta.Name,
					Title:  or(meta.Commit, meta.Description),
					URL:    meta.URL,
					Status: "verified",
					At:     meta.UpdatedAt,
				}
			}
		}
	} else if host == "npmjs.com" {
		if m := npmPkgPath.FindStringSubmatch(u.Path); m != nil {
			pkg := m[1]
			var np struct {
				Name     string `json:"name"`
				DistTags struct {
					Latest string `json:"latest"`
				} `json:"dist-tags"`
				Description string `json:"description"`
			}
			if err := s.ghGetJSON(ctx, "https://registry.npmjs.org/"+pkg, &np); err == nil && np.DistTags.Latest != "" {
				out = &shipProof{
					Kind:   "npm",
					Label:  "v" + np.DistTags.Latest,
					Repo:   or(np.Name, pkg),
					Title:  cut(trim(np.Description), 100),
					URL:    safe,
					Status: "released",
				}
			}
		}
	}

	if out != nil {
		s.previewCache.set(key, object{
			"kind": out.Kind, "label": out.Label, "repo": out.Repo, "title": out.Title,
			"url": out.URL, "additions": out.Additions, "deletions": out.Deletions,
			"status": out.Status, "at": out.At,
		}, 15*time.Minute)
	}
	return out, nil
}

func toFloat(v any) float64 {
	switch n := v.(type) {
	case int:
		return float64(n)
	case int64:
		return float64(n)
	case float64:
		return n
	default:
		return 0
	}
}

func (s *Server) shipProofEndpoint(r *request) error {
	raw := r.URL.Query().Get("url")
	proof, err := s.fetchShipProof(r.Context(), raw)
	if err != nil {
		return err
	}
	r.w.Header().Set("Cache-Control", "public, max-age=300, s-maxage=900")
	return r.json(200, object{"proof": proof})
}

/* ── 1-click Hackathon Squad Request to Join ── */

func (s *Server) applyTeam(r *request, m *member) error {
	ctx := r.Context()
	p, err := s.findPost(ctx, r.id)
	if err != nil {
		return err
	}
	if p.Kind != "team" {
		return fail(400, "This is not a team request post.")
	}
	if p.AuthorID == m.ID {
		return fail(400, "You cannot apply to your own team.")
	}
	var owner member
	if err := s.db.members.FindOne(ctx, bson.M{"_id": p.AuthorID, "blocked": false}).Decode(&owner); err != nil {
		return fail(404, noMember)
	}
	if mine, theirs, err := s.blocks(ctx, m.ID, owner.ID); err != nil {
		return err
	} else if mine || theirs {
		return fail(403, "You cannot message this person.")
	}

	// Build a crisp structured builder card DM (no cold awkward message)
	parts := []string{fmt.Sprintf("Squad request · @%s", m.Handle)}
	if p.EventSlug != "" {
		parts[0] += fmt.Sprintf(" for #%s", p.EventSlug)
	}
	if len(m.Stack) > 0 {
		limit := min(5, len(m.Stack))
		parts = append(parts, "Stack: "+strings.Join(m.Stack[:limit], ", "))
	}
	loc := strings.TrimSpace(strings.Join(func() []string {
		out := []string{}
		if m.City != "" {
			out = append(out, m.City)
		}
		if m.Country != "" {
			out = append(out, m.Country)
		}
		return out
	}(), ", "))
	if loc != "" {
		parts = append(parts, "Location: "+loc)
	}
	if m.GitHub != "" {
		ghLine := fmt.Sprintf("GitHub: https://github.com/%s", m.GitHub)
		if m.GitHubTotal > 0 {
			ghLine += fmt.Sprintf(" (%d contributions/yr)", m.GitHubTotal)
		}
		parts = append(parts, ghLine)
	}
	if note := r.body.text("note", 200); note != "" {
		parts = append(parts, "Note: "+note)
	}
	parts = append(parts, fmt.Sprintf("Post: /post/%s", p.ID))
	bodyText := strings.Join(parts, "\n")

	pair := []string{m.ID, owner.ID}
	slices.Sort(pair)
	chatID := pair[0] + ":" + pair[1]
	now := time.Now().Truncate(time.Millisecond)
	var existing chat
	err = s.db.chats.FindOne(ctx, bson.M{"_id": chatID}).Decode(&existing)
	if errors.Is(err, mongo.ErrNoDocuments) {
		_, err = s.db.chats.InsertOne(ctx, chat{
			ID: chatID, Members: pair, Open: false,
			LastText: cut(bodyText, 140), LastFrom: m.ID, LastAt: now,
		})
	} else if err == nil {
		open := existing.Open || existing.LastFrom != m.ID
		_, err = s.db.chats.UpdateOne(ctx, bson.M{"_id": chatID}, bson.M{"$set": bson.M{
			"open": open, "lastText": cut(bodyText, 140), "lastFrom": m.ID, "lastAt": now,
		}})
	}
	if err != nil {
		return err
	}
	msg := message{
		ID: newID(), Chat: chatID, From: m.ID, To: owner.ID,
		Text: bodyText, Read: false, CreatedAt: now,
	}
	if _, err := s.db.messages.InsertOne(ctx, msg); err != nil {
		return err
	}
	return r.json(201, object{"ok": true, "handle": owner.Handle})
}

/* ── Live Build Logs (Project Container Timelines) ── */

func (s *Server) projectLog(r *request) error {
	ctx := r.Context()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	handle := r.id
	slug := slugifyProject(r.URL.Query().Get("slug"))
	if slug == "" {
		return fail(400, "Project slug is required.")
	}
	m, err := s.memberByHandle(ctx, handle)
	if err != nil {
		return err
	}
	list, err := find[post](ctx, s.db.posts, bson.M{
		"authorId": m.ID,
		"project":  slug,
		"hidden":   false,
		"replyTo":  "",
	}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(50))
	if err != nil {
		return err
	}
	shaped, err := s.shapePosts(ctx, list, viewer)
	if err != nil {
		return err
	}
	name := slug
	for _, p := range list {
		if p.ProjectName != "" {
			name = p.ProjectName
			break
		}
	}
	return r.json(200, object{
		"author":  m.card(),
		"slug":    slug,
		"name":    name,
		"entries": shaped,
	})
}

/* ── Verified Debugger badge granted when a reply solves a Question ── */

func (s *Server) grantDebuggerBadge(ctx context.Context, memberID string) {
	dbg := badge{ID: "debugger", Name: "Debugger", Icon: "bug", For: "Solved a community question"}
	_, _ = s.db.members.UpdateOne(ctx, bson.M{
		"_id":       memberID,
		"badges.id": bson.M{"$ne": "debugger"},
	}, bson.M{"$push": bson.M{"badges": dbg}})
}
