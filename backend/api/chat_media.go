package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
)

// chatMedia holds a validated sticker or GIF attached to a DM or room message.
type chatMedia struct {
	Kind  string `bson:"kind" json:"kind"` // "sticker" or "gif"
	ID    string `bson:"id,omitempty" json:"id,omitempty"`
	Title string `bson:"title,omitempty" json:"title,omitempty"`
	URL   string `bson:"url,omitempty" json:"url,omitempty"`
}

var (
	stickerIDShape = regexp.MustCompile(`^[a-z0-9-]{2,32}$`)
	fxGifIDShape   = regexp.MustCompile(`^fx-[a-z0-9-]{2,32}$`)
	allowedGifHost = []string{
		"media.giphy.com",
		"media0.giphy.com",
		"media1.giphy.com",
		"media2.giphy.com",
		"media3.giphy.com",
		"media4.giphy.com",
		"i.giphy.com",
		"media.tenor.com",
		"c.tenor.com",
		"media1.tenor.com",
	}
	gifHTTP = &http.Client{Timeout: 5 * time.Second}
)

func readChatMedia(in input) (*chatMedia, error) {
	raw, ok := in["media"]
	if !ok || raw == nil {
		return nil, nil
	}
	obj, ok := raw.(map[string]any)
	if !ok {
		return nil, fail(400, "Invalid sticker or GIF attachment.")
	}
	kind := trim(str(obj["kind"]))
	id := trim(str(obj["id"]))
	title := cut(trim(str(obj["title"])), 80)
	link := trim(str(obj["url"]))

	switch kind {
	case "sticker":
		if !stickerIDShape.MatchString(id) {
			return nil, fail(400, "Unknown sticker.")
		}
		return &chatMedia{Kind: "sticker", ID: id, Title: title}, nil
	case "gif":
		if link == "" {
			if !fxGifIDShape.MatchString(id) {
				return nil, fail(400, "Unknown GIF.")
			}
			return &chatMedia{Kind: "gif", ID: id, Title: title}, nil
		}
		if len(link) > 400 {
			return nil, fail(400, "That GIF link is too long.")
		}
		u, err := url.Parse(link)
		if err != nil || u.Scheme != "https" || u.User != nil {
			return nil, fail(400, "Only HTTPS GIF links are allowed.")
		}
		host := strings.ToLower(u.Hostname())
		if !slices.Contains(allowedGifHost, host) {
			return nil, fail(400, "Use a GIF link from Giphy or Tenor.")
		}
		return &chatMedia{Kind: "gif", ID: cut(id, 48), Title: title, URL: u.String()}, nil
	default:
		return nil, fail(400, "Invalid media type.")
	}
}

func (m *chatMedia) label() string {
	if m == nil {
		return ""
	}
	if m.Kind == "sticker" {
		return "Sticker"
	}
	return "GIF"
}

// gifSearch proxies Giphy or Tenor when a server API key is configured.
// When no key is present, it returns configured=false so the UI shows built-in reaction cards.
func (s *Server) gifSearch(r *request, _ *member) error {
	q := cut(trim(r.URL.Query().Get("q")), 80)
	provider := ""
	switch {
	case s.giphyKey != "":
		provider = "giphy"
	case s.tenorKey != "":
		provider = "tenor"
	default:
		return r.json(200, object{"configured": false, "provider": "", "gifs": []object{}})
	}

	cacheKey := provider + ":" + strings.ToLower(q)
	if cached, ok := s.gifCache.get(cacheKey); ok {
		return r.json(200, cached)
	}

	var (
		gifs []object
		err  error
	)
	if provider == "giphy" {
		gifs, err = s.fetchGiphy(r.Context(), q)
	} else {
		gifs, err = s.fetchTenor(r.Context(), q)
	}
	if err != nil {
		return r.json(200, object{"configured": true, "provider": provider, "gifs": []object{}, "error": "Could not load GIFs right now."})
	}
	res := object{"configured": true, "provider": provider, "gifs": gifs}
	s.gifCache.set(cacheKey, res, 10*time.Minute)
	return r.json(200, res)
}

func (s *Server) fetchGiphy(ctx context.Context, q string) ([]object, error) {
	endpoint := "https://api.giphy.com/v1/gifs/trending"
	params := url.Values{"api_key": {s.giphyKey}, "limit": {"20"}, "rating": {"pg-13"}}
	if q != "" {
		endpoint = "https://api.giphy.com/v1/gifs/search"
		params.Set("q", q)
	}
	req, err := http.NewRequestWithContext(ctx, "GET", endpoint+"?"+params.Encode(), nil)
	if err != nil {
		return nil, err
	}
	resp, err := gifHTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return nil, fail(502, "GIF service error.")
	}
	var payload struct {
		Data []struct {
			ID     string `json:"id"`
			Title  string `json:"title"`
			Images struct {
				FixedWidth struct {
					URL string `json:"url"`
				} `json:"fixed_width"`
				FixedWidthSmall struct {
					URL string `json:"url"`
				} `json:"fixed_width_small"`
			} `json:"images"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}
	out := make([]object, 0, len(payload.Data))
	for _, g := range payload.Data {
		full := g.Images.FixedWidth.URL
		prev := g.Images.FixedWidthSmall.URL
		if full == "" {
			full = prev
		}
		if prev == "" {
			prev = full
		}
		if full == "" {
			continue
		}
		out = append(out, object{"id": g.ID, "title": cut(g.Title, 80), "url": full, "preview": prev})
	}
	return out, nil
}

func (s *Server) fetchTenor(ctx context.Context, q string) ([]object, error) {
	endpoint := "https://tenor.googleapis.com/v2/featured"
	params := url.Values{"key": {s.tenorKey}, "limit": {"20"}, "contentfilter": {"medium"}, "media_filter": {"gif,tinygif"}}
	if q != "" {
		endpoint = "https://tenor.googleapis.com/v2/search"
		params.Set("q", q)
	}
	req, err := http.NewRequestWithContext(ctx, "GET", endpoint+"?"+params.Encode(), nil)
	if err != nil {
		return nil, err
	}
	resp, err := gifHTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return nil, fail(502, "GIF service error.")
	}
	var payload struct {
		Results []struct {
			ID           string `json:"id"`
			ContentDesc  string `json:"content_description"`
			MediaFormats struct {
				Gif     struct{ URL string `json:"url"` } `json:"gif"`
				TinyGif struct{ URL string `json:"url"` } `json:"tinygif"`
			} `json:"media_formats"`
		} `json:"results"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}
	out := make([]object, 0, len(payload.Results))
	for _, g := range payload.Results {
		full := g.MediaFormats.Gif.URL
		prev := g.MediaFormats.TinyGif.URL
		if prev == "" {
			prev = full
		}
		if full == "" {
			full = prev
		}
		if full == "" {
			continue
		}
		out = append(out, object{"id": g.ID, "title": cut(g.ContentDesc, 80), "url": full, "preview": prev})
	}
	return out, nil
}

// ── Lightweight in-memory typing indicators (zero MongoDB writes) ──

const typingTTL = 4500 * time.Millisecond

type typingEntry struct {
	Handle  string
	Name    string
	Expires time.Time
}

type typingHub struct {
	mu      sync.Mutex
	entries map[string]map[string]typingEntry
}

func (t *typingHub) set(key, memberID, handle, name string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.entries == nil {
		t.entries = map[string]map[string]typingEntry{}
	}
	now := time.Now()
	bucket := t.entries[key]
	if bucket == nil {
		bucket = map[string]typingEntry{}
		t.entries[key] = bucket
	}
	for id, e := range bucket {
		if now.After(e.Expires) {
			delete(bucket, id)
		}
	}
	bucket[memberID] = typingEntry{Handle: handle, Name: name, Expires: now.Add(typingTTL)}
}

func (t *typingHub) clear(key, memberID string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if bucket := t.entries[key]; bucket != nil {
		delete(bucket, memberID)
		if len(bucket) == 0 {
			delete(t.entries, key)
		}
	}
}

func (t *typingHub) active(key, viewerID string, hidden []string) []object {
	t.mu.Lock()
	defer t.mu.Unlock()
	bucket := t.entries[key]
	if len(bucket) == 0 {
		return []object{}
	}
	now := time.Now()
	out := []object{}
	for id, e := range bucket {
		if now.After(e.Expires) {
			delete(bucket, id)
			continue
		}
		if id == viewerID || slices.Contains(hidden, id) {
			continue
		}
		out = append(out, object{"handle": e.Handle, "name": e.Name})
	}
	if len(bucket) == 0 {
		delete(t.entries, key)
	}
	return out
}

func roomTypingKey(communityID, roomName, thread string) string {
	return "room:" + communityID + ":" + roomName + ":" + thread
}

func dmTypingKey(a, b string) string {
	return "dm:" + chatID(a, b)
}

func (s *Server) roomTypingPost(r *request, m *member) error {
	ctx := r.Context()
	c, _, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	ch, err := c.room(str(r.body["room"]))
	if err != nil {
		return err
	}
	if ch.Voice || !c.canPost(ch, m.ID) {
		return r.json(200, object{"ok": false})
	}
	thread := str(r.body["thread"])
	key := roomTypingKey(c.ID, ch.Name, thread)
	if r.body.truthy("stop") {
		s.typing.clear(key, m.ID)
	} else {
		s.typing.set(key, m.ID, m.Handle, m.Name)
	}
	s.live.notifyTyping(c.ID)
	return r.json(200, object{"ok": true})
}

func (s *Server) roomTypingGet(r *request, m *member) error {
	ctx, q := r.Context(), r.URL.Query()
	c, _, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	ch, err := c.room(q.Get("room"))
	if err != nil {
		return err
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	key := roomTypingKey(c.ID, ch.Name, q.Get("thread"))
	return r.json(200, object{"typing": s.typing.active(key, m.ID, hidden)})
}

func (s *Server) dmTypingPost(r *request, m *member) error {
	ctx := r.Context()
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return r.json(200, object{"ok": false})
	}
	a, err := s.access(ctx, m, who)
	if err != nil || a.closed != "" {
		return r.json(200, object{"ok": false})
	}
	key := dmTypingKey(m.ID, who.ID)
	if r.body.truthy("stop") {
		s.typing.clear(key, m.ID)
	} else {
		s.typing.set(key, m.ID, m.Handle, m.Name)
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) dmTypingGet(r *request, m *member) error {
	ctx := r.Context()
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return r.json(200, object{"typing": []object{}})
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	key := dmTypingKey(m.ID, who.ID)
	return r.json(200, object{"typing": s.typing.active(key, m.ID, hidden)})
}
