// Package api is the Stackfolk backend: every /api route.
package api

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"runtime/debug"
	"strings"
	"sync"
	"time"

	"go.mongodb.org/mongo-driver/v2/mongo"
)

const (
	bodyLimit      = 64 * 1024
	contentLimit   = 512 * 1024
	imageBodyLimit = 2_306_867 // 2.2 MB
)

// Config holds the settings that come from the environment.
type Config struct {
	MongoURI      string
	AdminPassword string
	Vercel        bool // running on Vercel, which sets X-Real-IP
	TrustProxy    bool // behind a proxy that adds the visitor's address to X-Forwarded-For
	Turn          Relay
	GoogleClient  string // the OAuth client ID of the site; without it there is no Google button
	GiphyKey      string // optional Giphy API key for live GIF search
	TenorKey      string // optional Tenor v2 API key for live GIF search
}

// Relay is a TURN server. Calls go through it when two browsers cannot reach each other directly.
type Relay struct{ URL, Username, Password string }

type Server struct {
	live         liveHub
	typing       typingHub
	aroundCache  ttlCache[object]
	repoCache    ttlCache[*repoMeta]
	cardCache    ttlCache[object]
	previewCache ttlCache[object]
	gifCache     ttlCache[object]
	mongoURI     string
	opening      sync.Mutex
	db           *store // nil until Connect has worked
	password     string
	key          []byte // nil when the password is missing or too short
	vercel       bool
	trustProxy   bool
	stun         string
	turn         Relay
	routes       []route

	googleClient string
	googleKeys   googleKeys
	giphyKey     string
	tenorKey     string
}

// New makes the API. It connects to the database on the first request, or when Connect is called.
func New(cfg Config) (*Server, error) {
	key, err := deriveKey(cfg.AdminPassword)
	if err != nil {
		return nil, err
	}
	s := &Server{mongoURI: cfg.MongoURI, password: cfg.AdminPassword, key: key, vercel: cfg.Vercel, trustProxy: cfg.TrustProxy,
		stun: "stun:stun.l.google.com:19302", turn: cfg.Turn, googleClient: trim(cfg.GoogleClient),
		giphyKey: trim(cfg.GiphyKey), tenorKey: trim(cfg.TenorKey)}
	s.routes = s.buildRoutes()
	return s, nil
}

// request is what a route handler works with.
type request struct {
	*http.Request
	w    http.ResponseWriter
	id   string // the part of the address in brackets
	body input
}

type route struct {
	method  string
	pattern *regexp.Regexp
	admin   bool
	run     func(*request) error
}

type object = map[string]any

func (r *request) json(status int, payload any) error {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(payload); err != nil {
		return err
	}
	return r.raw(status, bytes.TrimRight(b.Bytes(), "\n"))
}

func (r *request) raw(status int, body []byte) error {
	r.w.Header().Set("Content-Length", fmt.Sprint(len(body)))
	r.w.WriteHeader(status)
	_, _ = r.w.Write(body) // fails only when the visitor has gone
	return nil
}

func (r *request) csv(name string, body []byte) error {
	h := r.w.Header()
	h.Set("Content-Type", "text/csv; charset=utf-8")
	h.Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s-%s.csv"`, name, time.Now().UTC().Format(time.DateOnly)))
	return r.raw(200, body)
}

const (
	uuid = `([0-9a-f-]{36})`
	slug = `([a-z0-9-]{1,80})`
)

var uuidShape = regexp.MustCompile(`^` + uuid + `$`)

func (s *Server) buildRoutes() []route {
	var routes []route
	add := func(method, path string, run func(*request) error) {
		path = strings.ReplaceAll(path, ".csv", `\.csv`)
		routes = append(routes, route{method, regexp.MustCompile("^" + path + "$"), false, run})
	}

	add("GET", "/api/health", func(r *request) error {
		if err := s.db.client.Ping(r.Context(), nil); err != nil {
			return err
		}
		return r.json(200, object{"ok": true})
	})
	add("GET", "/api/events", func(r *request) error {
		events, err := s.listPublicEvents(r.Context())
		if err != nil {
			return err
		}
		r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=60")
		return r.json(200, object{"events": events})
	})
	add("GET", "/api/events/"+slug, func(r *request) error {
		e, err := s.getPublicEvent(r.Context(), r.id)
		if err != nil {
			return err
		}
		return r.json(200, object{"event": e})
	})
	add("GET", "/api/events/"+slug+"/hub", s.eventHub)
	add("POST", "/api/events/"+slug+"/register", func(r *request) error {
		// Bots fill in every field, including the one people cannot see
		if r.body.truthy("website") {
			return fail(400, "We could not save that. Please try again.")
		}
		if err := s.limitForm(r.Request); err != nil {
			return err
		}
		memberID, err := s.viewerID(r.Request)
		if err != nil {
			return err
		}
		saved, err := s.registerForEvent(r.Context(), r.id, r.body, publicForm, memberID)
		if err != nil {
			return err
		}
		return r.json(201, object{"registration": saved})
	})
	add("GET", "/api/images/"+uuid, func(r *request) error {
		im, err := s.readImage(r.Context(), r.id)
		if err != nil {
			return err
		}
		if im.Scope != "" {
			return fail(404, "Picture not found.")
		}
		r.w.Header().Set("Content-Type", im.Type)
		r.w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		return r.raw(200, im.Data)
	})
	add("GET", "/api/images/"+uuid+"/share.jpg", s.sharePicture)
	add("GET", "/api/share/u/([A-Za-z0-9_]{3,20})", s.shareMember)
	add("GET", "/api/share/c/([A-Za-z0-9-]{1,80})", s.shareCommunity)
	add("GET", "/api/content", func(r *request) error {
		content, err := s.publicContent(r.Context())
		if err != nil {
			return err
		}
		r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=60")
		return r.json(200, object{"content": content})
	})
	add("GET", "/api/event", func(r *request) error {
		sum, err := s.zeroHackSummary(r.Context())
		if err != nil {
			return err
		}
		return r.json(200, sum)
	})
	add("POST", "/api/applications", func(r *request) error {
		if err := s.limitForm(r.Request); err != nil {
			return err
		}
		memberID, err := s.viewerID(r.Request)
		if err != nil {
			return err
		}
		saved, err := s.applyToZeroHack(r.Context(), r.body, memberID)
		if err != nil {
			return err
		}
		return r.json(201, object{"application": saved})
	})
	add("POST", "/api/newsletter", func(r *request) error {
		if err := s.limitForm(r.Request); err != nil {
			return err
		}
		if err := s.subscribe(r.Context(), r.body); err != nil {
			return err
		}
		return r.json(201, object{"ok": true})
	})
	add("POST", "/api/admin/login", func(r *request) error {
		cookie, err := s.login(r.Request, r.body)
		if err != nil {
			return err
		}
		r.w.Header().Set("Set-Cookie", cookie)
		return r.json(200, object{"ok": true})
	})
	add("POST", "/api/admin/logout", func(r *request) error {
		r.w.Header().Set("Set-Cookie", s.cookie(r.Request, cookieName, "", 0))
		return r.json(200, object{"ok": true})
	})

	// Accounts and the community
	member := func(method, path string, run func(*request, *member) error) {
		add(method, path, func(r *request) error {
			m, err := s.requireMember(r.Request)
			if err != nil {
				return err
			}
			return run(r, m)
		})
	}
	const handle = `([a-z0-9_]{3,20})`
	add("POST", "/api/signup", s.signUp)
	add("POST", "/api/signin", s.signIn)
	add("GET", "/api/google", func(r *request) error { return r.json(200, object{"clientId": s.googleClient}) })
	add("POST", "/api/google", s.googleSignIn)
	add("POST", "/api/signout", s.signOut)
	add("GET", "/api/me", s.me)
	member("PUT", "/api/me", s.updateProfile)
	member("PUT", "/api/me/avatar", s.updateAvatar)
	member("PUT", "/api/me/cover", s.updateCover)
	member("PUT", "/api/me/badge", s.wearBadge)
	member("POST", "/api/me/password", s.changePassword)
	member("POST", "/api/me/delete", s.deleteAccount)
	member("GET", "/api/me/suggested", s.suggested)
	member("GET", "/api/me/notifications", s.notificationList)
	member("GET", "/api/me/registrations", s.ownRegistrations)
	member("POST", "/api/me/registrations", s.claimRegistration)
	member("POST", "/api/me/registrations/"+uuid+"/cancel", s.cancelRegistration)
	add("GET", "/api/where", s.where)
	add("GET", "/api/discover", s.discover)
	add("GET", "/api/communities", s.listCommunities)
	member("POST", "/api/communities", s.createCommunity)
	add("GET", "/api/communities/"+slug, s.communityPage)
	member("PUT", "/api/communities/"+slug, s.updateCommunity)
	member("POST", "/api/communities/"+slug+"/join", s.joinCommunity)
	member("DELETE", "/api/communities/"+slug+"/join", s.joinCommunity)
	member("POST", "/api/communities/"+slug+"/events", s.createHostEvent)
	member("GET", "/api/me/communities", s.myCommunities)
	member("GET", "/api/me/rewards", s.myRewards)
	member("PUT", "/api/me/registrations/"+uuid+"/project", s.saveProject)
	member("POST", "/api/events/"+slug+"/scan", s.scan)
	add("GET", "/api/ranking", s.ranking)
	add("GET", "/api/shop", s.shop)
	member("POST", "/api/shop/"+uuid+"/buy", s.buy)
	member("POST", "/api/host/images", s.hostImage)
	member("GET", "/api/host/events/"+uuid, s.readHosted)
	member("PUT", "/api/host/events/"+uuid, s.updateHosted)
	member("DELETE", "/api/host/events/"+uuid, s.deleteHosted)
	member("GET", "/api/host/events/"+uuid+"/registrations", s.hostRegistrations)
	member("GET", "/api/host/events/"+uuid+"/registrations.csv", s.hostRegistrationsCSV)
	member("PATCH", "/api/host/registrations/"+uuid, s.updateHostRegistration)
	add("GET", "/api/feed", s.feed)
	member("POST", "/api/feed/signal", s.feedSignal)
	add("GET", "/api/suggest/mentions", s.suggestMentions)
	add("GET", "/api/around", s.around)
	add("GET", "/api/search", s.search)
	add("GET", "/api/github/repo", s.githubRepoPreview)
	add("GET", "/api/ship-proof", s.shipProofEndpoint)
	add("GET", "/api/link-preview", s.linkPreview)
	add("GET", "/api/projects/"+handle, s.projectLog)
	member("POST", "/api/posts", s.createPost)
	member("POST", "/api/posts/"+uuid+"/solve", s.solveQuestion)
	member("POST", "/api/posts/"+uuid+"/apply-team", s.applyTeam)
	add("GET", "/api/posts/"+uuid, s.thread)
	member("DELETE", "/api/posts/"+uuid, s.deleteOwnPost)
	member("POST", "/api/posts/"+uuid+"/like", s.likePost)
	member("DELETE", "/api/posts/"+uuid+"/like", s.likePost)
	member("POST", "/api/posts/"+uuid+"/report", s.reportPost)
	add("GET", "/api/members/"+handle, s.profile)
	add("GET", "/api/members/"+handle+"/card", s.memberHoverCard)
	add("GET", "/api/members/"+handle+"/activity", s.activity)
	member("PUT", "/api/me/github", s.connectGitHub)
	member("POST", "/api/me/github/sync", s.syncGitHub)
	member("POST", "/api/members/"+handle+"/follow", s.followMember)
	member("DELETE", "/api/members/"+handle+"/follow", s.followMember)
	member("POST", "/api/members/"+handle+"/block", s.shutOut)
	member("DELETE", "/api/members/"+handle+"/block", s.shutOut)
	add("GET", "/api/builders", s.builders)
	member("GET", "/api/members/"+handle+"/(?:followers|following)", s.followList)
	member("PUT", "/api/me/place", s.updatePlace)
	member("GET", "/api/media/gifs", s.gifSearch)
	member("GET", "/api/me/messages", s.chats)
	member("GET", "/api/me/messages/"+handle, s.conversation)
	member("POST", "/api/me/messages/"+handle, s.sendMessage)
	member("GET", "/api/me/messages/"+handle+"/typing", s.dmTypingGet)
	member("POST", "/api/me/messages/"+handle+"/typing", s.dmTypingPost)
	member("POST", "/api/me/messages/"+handle+"/report", s.reportChat)
	member("GET", "/api/me/photos/"+uuid, s.privatePhoto)
	member("GET", "/api/me/ice", s.iceServers)
	member("GET", "/api/me/calls", s.ringing)
	member("POST", "/api/me/calls/"+handle, s.startCall)
	member("GET", "/api/me/calls/"+uuid, s.readCall)
	member("POST", "/api/me/calls/"+uuid+"/answer", s.answerCall)
	member("POST", "/api/me/calls/"+uuid+"/end", s.endCall)
	member("GET", "/api/rooms/"+slug, s.listRooms)
	member("GET", "/api/rooms/"+slug+"/live", s.liveRooms)
	member("GET", "/api/rooms/"+slug+"/typing", s.roomTypingGet)
	member("POST", "/api/rooms/"+slug+"/typing", s.roomTypingPost)
	member("PUT", "/api/rooms/"+slug+"/role", s.changeRole)
	member("POST", "/api/rooms/"+slug+"/voice", s.voiceRoom)
	member("PUT", "/api/room-messages/"+uuid+"/reaction", s.reactInRoom)
	member("PUT", "/api/rooms/"+slug, s.saveRooms)
	member("GET", "/api/rooms/"+slug+"/messages", s.readRoom)
	member("POST", "/api/rooms/"+slug+"/messages", s.writeInRoom)
	member("DELETE", "/api/room-messages/"+uuid, s.deleteRoomMessage)
	member("POST", "/api/room-messages/"+uuid+"/report", s.reportRoomMessage)

	// Everything from here on needs the admin session
	public := len(routes)

	add("GET", "/api/admin/overview", func(r *request) error {
		events, err := s.listAdminEvents(r.Context())
		if err != nil {
			return err
		}
		totals, err := s.dashboardTotals(r.Context())
		if err != nil {
			return err
		}
		return r.json(200, object{"events": events, "totals": totals})
	})
	add("POST", "/api/admin/events", func(r *request) error {
		e, err := s.createEvent(r.Context(), r.body)
		if err != nil {
			return err
		}
		return r.json(201, object{"event": e})
	})
	add("PUT", "/api/admin/events/"+uuid, func(r *request) error {
		e, err := s.updateEvent(r.Context(), r.id, r.body)
		if err != nil {
			return err
		}
		return r.json(200, object{"event": e})
	})
	add("DELETE", "/api/admin/events/"+uuid, func(r *request) error {
		if err := s.deleteEvent(r.Context(), r.id); err != nil {
			return err
		}
		return r.json(200, object{"ok": true})
	})
	add("POST", "/api/admin/images", func(r *request) error {
		address, err := s.saveImage(r.Context(), r.body)
		if err != nil {
			return err
		}
		return r.json(201, object{"url": address})
	})
	add("GET", "/api/admin/content", func(r *request) error {
		content, err := s.listContent(r.Context())
		if err != nil {
			return err
		}
		return r.json(200, object{"content": content})
	})
	add("PUT", "/api/admin/content/("+strings.Join(sectionNames(), "|")+")", func(r *request) error {
		saved, err := s.saveContent(r.Context(), r.id, r.body)
		if err != nil {
			return err
		}
		return r.json(200, saved)
	})
	add("POST", "/api/admin/registrations", func(r *request) error {
		saved, err := s.addRegistration(r.Context(), r.body)
		if err != nil {
			return err
		}
		return r.json(201, object{"registration": saved})
	})
	add("PATCH", "/api/admin/registrations", func(r *request) error {
		n, err := s.updateRegistrations(r.Context(), r.body)
		if err != nil {
			return err
		}
		return r.json(200, object{"changed": n})
	})
	add("GET", "/api/admin/registrations", func(r *request) error {
		page, err := s.listRegistrations(r.Context(), r.URL.Query())
		if err != nil {
			return err
		}
		return r.json(200, page)
	})
	add("GET", "/api/admin/registrations.csv", func(r *request) error {
		body, err := s.registrationsCSV(r.Context(), r.URL.Query())
		if err != nil {
			return err
		}
		return r.csv("registrations", body)
	})
	add("PATCH", "/api/admin/registrations/"+uuid, func(r *request) error {
		saved, err := s.updateRegistration(r.Context(), r.id, r.body)
		if err != nil {
			return err
		}
		return r.json(200, object{"registration": saved})
	})
	add("DELETE", "/api/admin/registrations/"+uuid, func(r *request) error {
		if err := s.deleteRegistration(r.Context(), r.id); err != nil {
			return err
		}
		return r.json(200, object{"ok": true})
	})
	add("GET", "/api/admin/subscribers", func(r *request) error {
		list, err := s.listSubscribers(r.Context())
		if err != nil {
			return err
		}
		return r.json(200, object{"subscribers": list})
	})
	add("DELETE", "/api/admin/subscribers", func(r *request) error {
		if err := s.deleteSubscriber(r.Context(), r.URL.Query().Get("email")); err != nil {
			return err
		}
		return r.json(200, object{"ok": true})
	})
	add("GET", "/api/admin/subscribers.csv", func(r *request) error {
		body, err := s.subscribersCSV(r.Context())
		if err != nil {
			return err
		}
		return r.csv("subscribers", body)
	})

	add("GET", "/api/admin/community", s.moderation)
	add("GET", "/api/admin/events/"+uuid+"/rewards", s.eventRewards)
	add("POST", "/api/admin/events/"+uuid+"/rewards", s.createReward)
	add("POST", "/api/admin/events/"+uuid+"/scanner", s.openScanner)
	add("PUT", "/api/admin/rewards/"+uuid, s.updateReward)
	add("DELETE", "/api/admin/rewards/"+uuid, s.deleteReward)
	add("GET", "/api/admin/shop", s.adminShop)
	add("DELETE", "/api/admin/message-reports/([0-9a-f-]{36}:[0-9a-f-]{36}(?::room)?)", s.dismissChatReport)
	add("GET", "/api/admin/reported-photos/"+uuid, s.reportedPhoto)
	add("POST", "/api/admin/products", s.createProduct)
	add("PUT", "/api/admin/products/"+uuid, s.updateProduct)
	add("DELETE", "/api/admin/products/"+uuid, s.deleteProduct)
	add("PATCH", "/api/admin/orders/"+uuid, s.updateOrder)
	add("GET", "/api/admin/communities", s.adminCommunities)
	add("PATCH", "/api/admin/communities/"+uuid, s.decideCommunity)
	add("GET", "/api/admin/members/"+uuid+"/events", s.memberEvents)
	add("DELETE", "/api/admin/posts/"+uuid, s.removeReportedPost)
	add("DELETE", "/api/admin/posts/"+uuid+"/reports", s.dismissReports)
	add("PATCH", "/api/admin/members/"+uuid, s.blockMember)
	add("POST", "/api/admin/members/"+uuid+"/password", s.resetMemberPassword)

	for i := public; i < len(routes); i++ {
		routes[i].admin = true
	}
	return routes
}

var jsonType = regexp.MustCompile(`(?i)^application/json\b`)

func readBody(w http.ResponseWriter, r *http.Request, limit int64) (input, error) {
	if !jsonType.MatchString(r.Header.Get("Content-Type")) {
		return nil, fail(415, "Send JSON.")
	}
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return nil, fail(413, "That is too much data.")
	}
	var body input
	if err == nil && len(raw) == 0 {
		return input{}, nil
	}
	if err != nil || json.Unmarshal(raw, &body) != nil || body == nil {
		return nil, fail(400, "That request could not be read.")
	}
	return body, nil
}

func (s *Server) handle(w http.ResponseWriter, r *http.Request) error {
	path := strings.TrimRight(r.URL.EscapedPath(), "/")
	signsInOrOut := strings.HasSuffix(path, "/login") || strings.HasSuffix(path, "/logout")
	// Anything under /api/admin needs a session, even an address that does not exist
	if strings.HasPrefix(path, "/api/admin/") && !signsInOrOut {
		if err := s.requireAdmin(r); err != nil {
			return err
		}
	}

	method := r.Method
	if method == http.MethodHead {
		method = http.MethodGet
	}
	status := 404
	for _, rt := range s.routes {
		match := rt.pattern.FindStringSubmatch(path)
		if match == nil {
			continue
		}
		if rt.method != method {
			status = 405
			continue
		}
		if rt.admin {
			if err := s.requireAdmin(r); err != nil {
				return err
			}
		}
		if id := r.URL.Query().Get("event"); id != "" && !uuidShape.MatchString(id) {
			return fail(400, "That event is not valid.")
		}
		req := &request{Request: r, w: w, body: input{}}
		if len(match) > 1 {
			req.id = match[1]
		}
		if (method == "POST" || method == "PUT" || method == "PATCH") && !strings.HasSuffix(path, "/logout") {
			limit := int64(bodyLimit)
			if strings.HasSuffix(path, "/images") || path == "/api/me/cover" || path == "/api/me/avatar" {
				limit = imageBodyLimit
			} else if strings.HasPrefix(path, "/api/admin/content/") || path == "/api/posts" || strings.Contains(path, "/rewards") ||
				strings.HasPrefix(path, "/api/me/messages/") || strings.HasPrefix(path, "/api/rooms/") {
				limit = contentLimit
			}
			var err error
			if req.body, err = readBody(w, r, limit); err != nil {
				return err
			}
		}
		if err := s.Connect(); err != nil {
			return err
		}
		return rt.run(req)
	}
	return fail(status, "There is nothing at this address.")
}

const requestLimit = 15 * time.Second

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	h := w.Header()
	h.Set("Content-Type", "application/json; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")

	// Skip gzip for SSE live streams and already-compressed binary images
	out := w
	var gzw *gzipWriter
	path := r.URL.Path
	if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") &&
		!strings.HasSuffix(path, "/live") &&
		!strings.HasPrefix(path, "/api/images/") &&
		!strings.HasPrefix(path, "/api/me/photos/") {
		gz := gzipPool.Get().(*gzip.Writer)
		gzw = &gzipWriter{ResponseWriter: w, gz: gz}
		out = gzw
		defer func() {
			if gzw.compressed {
				gzw.Close()
			} else {
				gz.Reset(nil)
				gzipPool.Put(gz)
			}
		}()
	}

	defer func() {
		if p := recover(); p != nil {
			log.Printf("[api] %s %s panic: %v\n%s", r.Method, r.URL.Path, p, debug.Stack())
			s.sendError(out, r, errors.New("panic"))
		}
		if gzw == nil || !gzw.wroteHeader {
			out.Header().Set("Server-Timing", fmt.Sprintf("app;dur=%.1f", float64(time.Since(start).Microseconds())/1000))
		}
	}()
	// Better a clear message than a page that waits forever when the database is slow to answer
	ctx, cancel := context.WithTimeout(r.Context(), requestLimit)
	defer cancel()
	r = r.WithContext(ctx)
	if err := s.handle(out, r); err != nil {
		s.sendError(out, r, err)
	}
}

func (s *Server) sendError(w http.ResponseWriter, r *http.Request, err error) {
	var known *httpError
	if !errors.As(err, &known) {
		log.Printf("[api] %s %s %v", r.Method, r.URL.Path, err)
		known = &httpError{status: 500, message: "Something went wrong on our side. Please try again."}
		if mongo.IsTimeout(err) || errors.Is(err, context.DeadlineExceeded) {
			known = &httpError{status: 503, message: "The connection is slow right now. Please try again in a moment."}
		}
	}
	payload := object{"error": known.message}
	if known.field != "" {
		payload["field"] = known.field
	}
	_ = (&request{Request: r, w: w}).json(known.status, payload)
}
