package api

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"golang.org/x/crypto/scrypt"
)

// One admin password (ADMIN_PASSWORD) and a signed, HTTP-only session cookie.
// The signing key comes from the password, so changing the password signs everyone out.

const (
	cookieName     = "sf_admin"
	sessionSeconds = 7 * 24 * 60 * 60
	minPassword    = 12
)

func deriveKey(password string) ([]byte, error) {
	if length(password) < minPassword {
		return nil, nil
	}
	return scrypt.Key([]byte(password), []byte("stackfolk-admin-session"), 16384, 8, 1, 32)
}

func (s *Server) sign(value string) (string, error) {
	if s.key == nil {
		return "", fail(503, fmt.Sprintf("Set ADMIN_PASSWORD (at least %d characters) on the server to use the dashboard.", minPassword))
	}
	mac := hmac.New(sha256.New, s.key)
	mac.Write([]byte(value))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil)), nil
}

func same(a, b string) bool {
	x, y := sha256.Sum256([]byte(a)), sha256.Sum256([]byte(b))
	return subtle.ConstantTimeCompare(x[:], y[:]) == 1
}

func (s *Server) cookie(r *http.Request, name, value string, maxAge int) string {
	sameSite := "Strict"
	if name == memberCookie {
		sameSite = "Lax" // keeps member signed in across OAuth and external links
	}
	c := fmt.Sprintf("%s=%s; Path=/; HttpOnly; SameSite=%s; Max-Age=%d", name, value, sameSite, maxAge)
	if s.vercel || r.Header.Get("X-Forwarded-Proto") == "https" {
		c += "; Secure"
	}
	return c
}

func (s *Server) clientIP(r *http.Request) string {
	if s.vercel && r.Header.Get("X-Real-Ip") != "" {
		return r.Header.Get("X-Real-Ip")
	}
	if s.trustProxy {
		// Only the last entry was written by our own proxy; a visitor can make up the ones before it.
		all := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
		if ip := strings.TrimSpace(all[len(all)-1]); ip != "" {
			return ip
		}
	}
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return host
	}
	return "unknown"
}

// rateLimit counts a hit for key and refuses once there are more than max in the window.
// It returns the stored form of the key, for clearing it.
func (s *Server) rateLimit(ctx context.Context, key string, max int64, minutes int, message string) (string, error) {
	sum := sha256.Sum256([]byte(key))
	hashed := base64.RawURLEncoding.EncodeToString(sum[:])
	now := time.Now()
	// Old hits are removed by the index on "at"
	if _, err := s.db.rateHits.InsertOne(ctx, bson.M{"key": hashed, "at": now}); err != nil {
		return "", err
	}
	since := now.Add(-time.Duration(minutes) * time.Minute)
	n, err := s.db.rateHits.CountDocuments(ctx, bson.M{"key": hashed, "at": bson.M{"$gt": since}})
	if err != nil {
		return "", err
	}
	if n > max {
		return "", fail(429, message)
	}
	return hashed, nil
}

// limitForm is generous, because a whole campus can share one address.
func (s *Server) limitForm(r *http.Request) error {
	_, err := s.rateLimit(r.Context(), "form:"+s.clientIP(r), 60, 60,
		"Too many sign-ups from this network. Please try again in an hour.")
	return err
}

func (s *Server) login(r *http.Request, in input) (string, error) {
	expires := strconv.FormatInt(time.Now().Unix()+sessionSeconds, 10)
	signature, err := s.sign(expires)
	if err != nil {
		return "", err
	}
	hashed, err := s.rateLimit(r.Context(), "login:"+s.clientIP(r), 8, 15, "Too many attempts. Wait 15 minutes and try again.")
	if err != nil {
		return "", err
	}
	if !same(str(in["password"]), s.password) {
		return "", fail(401, "That password is not right.")
	}
	if _, err := s.db.rateHits.DeleteMany(r.Context(), bson.M{"key": hashed}); err != nil {
		return "", err
	}
	return s.cookie(r, cookieName, expires+"."+signature, sessionSeconds), nil
}

func (s *Server) requireAdmin(r *http.Request) error {
	denied := fail(401, "Please sign in.")
	c, err := r.Cookie(cookieName)
	if err != nil {
		return denied
	}
	expires, signature, _ := strings.Cut(c.Value, ".")
	if expires == "" || signature == "" {
		return denied
	}
	want, err := s.sign(expires)
	if err != nil {
		return err
	}
	until, err := strconv.ParseInt(expires, 10, 64)
	if !same(signature, want) || err != nil || until <= time.Now().Unix() {
		return denied
	}
	return nil
}
