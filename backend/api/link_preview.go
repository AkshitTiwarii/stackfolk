package api

import (
	"context"
	"errors"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const (
	previewMaxBytes = 256 * 1024
	previewTTL      = 6 * time.Hour
	previewMissTTL  = 10 * time.Minute
)

var (
	metaTagRe = regexp.MustCompile(`(?is)<meta\s+[^>]*>`)
	attrRe    = regexp.MustCompile(`(?is)([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))`)
	titleRe   = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
)

func isPublicIP(ip net.IP) bool {
	if ip == nil {
		return false
	}
	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() {
		return false
	}
	if ip4 := ip.To4(); ip4 != nil {
		// Reject CGNAT 100.64.0.0/10 and reserved ranges
		if ip4[0] == 100 && ip4[1] >= 64 && ip4[1] <= 127 {
			return false
		}
		if ip4[0] == 0 {
			return false
		}
	}
	return true
}

func validatePublicURL(raw string) (*url.URL, error) {
	raw = trim(raw)
	if raw == "" || len(raw) > 800 {
		return nil, fail(400, "Invalid URL.")
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, fail(400, "Only http/https links can be previewed.")
	}
	host := strings.ToLower(u.Hostname())
	if host == "" || host == "localhost" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") {
		return nil, fail(400, "Private addresses cannot be previewed.")
	}
	if port := u.Port(); port != "" && port != "80" && port != "443" {
		return nil, fail(400, "Unsupported port.")
	}
	if ip := net.ParseIP(host); ip != nil && !isPublicIP(ip) {
		return nil, fail(400, "Private addresses cannot be previewed.")
	}
	return u, nil
}

func safePreviewClient() *http.Client {
	dialer := &net.Dialer{Timeout: 3 * time.Second}
	tr := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil || len(ips) == 0 {
				return nil, errors.New("dns lookup failed")
			}
			for _, ip := range ips {
				if isPublicIP(ip.IP) {
					return dialer.DialContext(ctx, network, net.JoinHostPort(ip.IP.String(), port))
				}
			}
			return nil, errors.New("blocked non-public ip")
		},
	}
	return &http.Client{
		Timeout:   5 * time.Second,
		Transport: tr,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 4 {
				return errors.New("too many redirects")
			}
			_, err := validatePublicURL(req.URL.String())
			return err
		},
	}
}

var previewHTTP = safePreviewClient()

func parseAttrs(tag string) map[string]string {
	attrs := map[string]string{}
	for _, m := range attrRe.FindAllStringSubmatch(tag, -1) {
		k := strings.ToLower(m[1])
		v := m[2]
		if v == "" {
			v = m[3]
		}
		if v == "" {
			v = m[4]
		}
		attrs[k] = html.UnescapeString(trim(v))
	}
	return attrs
}

func resolveImageURL(base *url.URL, raw string) string {
	raw = trim(raw)
	if raw == "" || strings.HasPrefix(strings.ToLower(raw), "data:") {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	resolved := base.ResolveReference(u)
	if resolved.Scheme != "http" && resolved.Scheme != "https" {
		return ""
	}
	if _, err := validatePublicURL(resolved.String()); err != nil {
		return ""
	}
	return resolved.String()
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

func extractPreview(finalURL *url.URL, body string) object {
	og := map[string]string{}
	for _, tag := range metaTagRe.FindAllString(body, 80) {
		a := parseAttrs(tag)
		key := strings.ToLower(firstNonEmpty(a["property"], a["name"]))
		content := a["content"]
		if key != "" && content != "" && og[key] == "" {
			og[key] = content
		}
	}
	title := firstNonEmpty(og["og:title"], og["twitter:title"])
	if title == "" {
		if m := titleRe.FindStringSubmatch(body); m != nil {
			title = html.UnescapeString(trim(m[1]))
		}
	}
	desc := firstNonEmpty(og["og:description"], og["twitter:description"], og["description"])
	img := resolveImageURL(finalURL, firstNonEmpty(og["og:image:secure_url"], og["og:image"], og["twitter:image:src"], og["twitter:image"]))
	site := firstNonEmpty(og["og:site_name"], strings.TrimPrefix(strings.ToLower(finalURL.Hostname()), "www."))
	return object{
		"url":         finalURL.String(),
		"domain":      strings.TrimPrefix(strings.ToLower(finalURL.Hostname()), "www."),
		"site":        cut(trim(site), 48),
		"title":       cut(trim(strings.Join(strings.Fields(title), " ")), 140),
		"description": cut(trim(strings.Join(strings.Fields(desc), " ")), 220),
		"image":       img,
	}
}

type linkPreviewData struct {
	URL         string `bson:"url" json:"url"`
	Domain      string `bson:"domain" json:"domain"`
	Site        string `bson:"site,omitempty" json:"site,omitempty"`
	Title       string `bson:"title,omitempty" json:"title,omitempty"`
	Description string `bson:"description,omitempty" json:"description,omitempty"`
	Image       string `bson:"image,omitempty" json:"image,omitempty"`
}

func (s *Server) fetchLinkPreview(ctx context.Context, raw string) (*linkPreviewData, error) {
	u, err := validatePublicURL(raw)
	if err != nil {
		return nil, err
	}
	key := u.String()
	if cached, hit := s.previewCache.get(key); hit {
		if cached == nil {
			return nil, nil
		}
		return &linkPreviewData{
			URL:         str(cached["url"]),
			Domain:      str(cached["domain"]),
			Site:        str(cached["site"]),
			Title:       str(cached["title"]),
			Description: str(cached["description"]),
			Image:       str(cached["image"]),
		}, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, key, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; StackfolkBot/1.0; +https://www.stackfolk.org)")
	req.Header.Set("Accept", "text/html,application/xhtml+xml")
	resp, err := previewHTTP.Do(req)
	if err != nil {
		s.previewCache.set(key, nil, previewMissTTL)
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 || !strings.Contains(strings.ToLower(resp.Header.Get("Content-Type")), "html") {
		s.previewCache.set(key, nil, previewMissTTL)
		return nil, nil
	}
	buf, err := io.ReadAll(io.LimitReader(resp.Body, previewMaxBytes))
	if err != nil {
		s.previewCache.set(key, nil, previewMissTTL)
		return nil, err
	}
	rawPreview := extractPreview(resp.Request.URL, string(buf))
	if rawPreview["title"] == "" && rawPreview["image"] == "" {
		s.previewCache.set(key, nil, previewMissTTL)
		return nil, nil
	}
	s.previewCache.set(key, rawPreview, previewTTL)
	return &linkPreviewData{
		URL:         str(rawPreview["url"]),
		Domain:      str(rawPreview["domain"]),
		Site:        str(rawPreview["site"]),
		Title:       str(rawPreview["title"]),
		Description: str(rawPreview["description"]),
		Image:       str(rawPreview["image"]),
	}, nil
}

var firstURLRe = regexp.MustCompile(`https?://[^\s<>"]+`)

func extractFirstPreviewableURL(text string) string {
	clean := codeBlock.ReplaceAllString(text, " ")
	for _, match := range firstURLRe.FindAllString(clean, 5) {
		u := strings.TrimRight(match, ".,;:!?)]}'*")
		low := strings.ToLower(u)
		if strings.Contains(low, "figma.com/") || strings.Contains(low, "loom.com/share/") || strings.Contains(low, "gist.github.com/") {
			continue
		}
		return u
	}
	return ""
}

func (s *Server) linkPreview(r *request) error {
	raw := r.URL.Query().Get("url")
	if _, err := validatePublicURL(raw); err != nil {
		return err
	}
	preview, _ := s.fetchLinkPreview(r.Context(), raw)
	if preview == nil {
		return r.json(200, object{"preview": nil})
	}
	r.w.Header().Set("Cache-Control", "public, max-age=3600, s-maxage=21600")
	return r.json(200, object{"preview": preview})
}
