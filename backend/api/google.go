package api

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math/big"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

// Signing in with Google. The button on the page gets an ID token from Google, which says who someone is.
// The token is only worth something after its signature, audience and dates are checked here.

// googleKeysURL is where Google publishes the keys it signs with. A variable, so tests can use their own.
var googleKeysURL = "https://www.googleapis.com/oauth2/v3/certs"

const (
	clockSkew    = time.Minute
	confirmedFor = 5 * time.Minute // how recent a token has to be to confirm a sensitive change
)

type googleAccount struct {
	ID       string // stays the same when the address changes
	Email    string
	Name     string
	Picture  string
	IssuedAt time.Time
}

// googleKeys keeps Google's public keys for an hour.
type googleKeys struct {
	sync.Mutex
	keys    map[string]*rsa.PublicKey
	fetched time.Time
}

func (g *googleKeys) get(ctx context.Context, id string) (*rsa.PublicKey, error) {
	g.Lock()
	defer g.Unlock()
	age := time.Since(g.fetched)
	// An unknown key can be a new one, but made-up ones must not cause a request to Google each time
	if key := g.keys[id]; age < time.Hour && (key != nil || age < time.Minute) {
		return key, nil
	}
	ctx, cancel := context.WithTimeout(ctx, 6*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, googleKeysURL, nil)
	if err != nil {
		return nil, err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	var set struct {
		Keys []struct{ Kid, Kty, N, E string }
	}
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("google keys: %s", res.Status)
	}
	if err := json.NewDecoder(http.MaxBytesReader(nil, res.Body, 256*1024)).Decode(&set); err != nil {
		return nil, err
	}
	keys := map[string]*rsa.PublicKey{}
	for _, k := range set.Keys {
		n, errN := base64.RawURLEncoding.DecodeString(k.N)
		e, errE := base64.RawURLEncoding.DecodeString(k.E)
		if k.Kty == "RSA" && errN == nil && errE == nil && len(e) <= 4 {
			keys[k.Kid] = &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: int(new(big.Int).SetBytes(e).Int64())}
		}
	}
	if len(keys) == 0 {
		return nil, errors.New("google keys: none in the answer")
	}
	g.keys, g.fetched = keys, time.Now()
	return keys[id], nil
}

func tokenPart(part string, into any) bool {
	raw, err := base64.RawURLEncoding.DecodeString(part)
	return err == nil && json.Unmarshal(raw, into) == nil
}

// readGoogle checks the token in the request and returns whose it is.
func (s *Server) readGoogle(r *request) (*googleAccount, error) {
	if s.googleClient == "" {
		return nil, fail(503, "Signing in with Google is not set up yet.")
	}
	refused := failField(401, "Google could not confirm that. Please try again.", "credential")
	token, _ := r.body["credential"].(string)
	parts := strings.Split(token, ".")
	var head struct{ Alg, Kid string }
	if len(token) > 8192 || len(parts) != 3 || !tokenPart(parts[0], &head) || head.Alg != "RS256" {
		return nil, refused
	}
	key, err := s.googleKeys.get(r.Context(), head.Kid)
	if err != nil {
		log.Print("[google] ", err)
		return nil, fail(503, "Google cannot be reached right now. Please try again in a minute.")
	}
	signature, err := base64.RawURLEncoding.DecodeString(parts[2])
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if key == nil || err != nil || rsa.VerifyPKCS1v15(key, crypto.SHA256, sum[:], signature) != nil {
		return nil, refused
	}
	var c struct {
		Iss, Aud, Sub, Email, Name, Picture string
		Verified                            bool `json:"email_verified"`
		Iat, Exp                            int64
	}
	if !tokenPart(parts[1], &c) || c.Aud != s.googleClient || c.Sub == "" ||
		!slices.Contains([]string{"https://accounts.google.com", "accounts.google.com"}, c.Iss) {
		return nil, refused
	}
	now, issued := time.Now(), time.Unix(c.Iat, 0)
	if issued.After(now.Add(clockSkew)) || now.After(time.Unix(c.Exp, 0).Add(clockSkew)) {
		return nil, failField(401, "That took a while, so Google has to confirm it is you again.", "credential")
	}
	if !c.Verified {
		return nil, failField(403, "Google has not confirmed the email address of this account yet.", "credential")
	}
	email, err := readEmail(input{"email": c.Email})
	if err != nil {
		return nil, err
	}
	return &googleAccount{c.Sub, email, c.Name, c.Picture, issued}, nil
}

// googleSignIn signs someone in, or says what is still needed: details for a new account, or the
// password of the account that already has this address. Addresses are not verified at sign-up, so
// without that password someone could register another person's address and wait for them to join.
func (s *Server) googleSignIn(r *request) error {
	if _, err := s.rateLimit(r.Context(), "google:"+s.clientIP(r.Request), 100, 15, slowDown); err != nil {
		return err
	}
	g, err := s.readGoogle(r)
	if err != nil {
		return err
	}
	var m member
	err = s.db.members.FindOne(r.Context(), bson.M{"googleId": g.ID}).Decode(&m)
	if err == nil {
		return s.welcome(r, &m)
	}
	if !errors.Is(err, mongo.ErrNoDocuments) {
		return err
	}

	err = s.db.members.FindOne(r.Context(), bson.M{"email": g.Email}).Decode(&m)
	if errors.Is(err, mongo.ErrNoDocuments) {
		photo := g.Picture
		if !strings.HasPrefix(photo, googlePhotos) {
			photo = ""
		}
		if _, sent := r.body["handle"]; !sent {
			return r.json(200, object{"next": "details", "name": cut(trim(g.Name), 60), "email": g.Email, "picture": photo})
		}
		if !r.body.truthy("usePhoto") {
			photo = ""
		}
		return s.createMember(r, &member{Email: g.Email, GoogleID: g.ID}, "", photo)
	}
	if err != nil {
		return err
	}
	if m.GoogleID != "" {
		return fail(409, "The account with this email uses another Google account.")
	}
	if !r.body.truthy("password") {
		return r.json(200, object{"next": "password", "email": g.Email})
	}
	found, err := s.checkSignIn(r, g.Email)
	if err != nil {
		return err
	}
	if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": found.ID}, bson.M{"$set": bson.M{"googleId": g.ID}}); err != nil {
		return err
	}
	found.GoogleID = g.ID
	return s.welcome(r, found)
}

// confirmGoogle lets a member without a password confirm a sensitive change.
func (s *Server) confirmGoogle(r *request, m *member) error {
	g, err := s.readGoogle(r)
	if err != nil {
		return err
	}
	if g.ID != m.GoogleID {
		return failField(403, "That is a different Google account. Choose the one you sign in with.", "credential")
	}
	if time.Since(g.IssuedAt) > confirmedFor {
		return failField(403, "That took a while, so Google has to confirm it is you again.", "credential")
	}
	return nil
}
