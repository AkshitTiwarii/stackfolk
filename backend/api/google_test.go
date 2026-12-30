package api

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestReadGoogle(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	enc := base64.RawURLEncoding.EncodeToString
	asked := 0
	google := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		asked++
		_ = json.NewEncoder(w).Encode(object{"keys": []object{{"kid": "one", "kty": "RSA", "alg": "RS256",
			"n": enc(key.N.Bytes()), "e": enc(big.NewInt(int64(key.E)).Bytes())}}})
	}))
	defer google.Close()
	before := googleKeysURL
	googleKeysURL = google.URL
	defer func() { googleKeysURL = before }()

	now := time.Now().Unix()
	token := func(by *rsa.PrivateKey, head, changes object) string {
		h := object{"alg": "RS256", "kid": "one"}
		c := object{"iss": "https://accounts.google.com", "aud": "site", "sub": "42", "email": "Ann@Example.com",
			"email_verified": true, "name": "Ann", "iat": now, "exp": now + 3600}
		for k, v := range head {
			h[k] = v
		}
		for k, v := range changes {
			c[k] = v
		}
		a, _ := json.Marshal(h)
		b, _ := json.Marshal(c)
		text := enc(a) + "." + enc(b)
		sum := sha256.Sum256([]byte(text))
		sig, err := rsa.SignPKCS1v15(rand.Reader, by, crypto.SHA256, sum[:])
		if err != nil {
			t.Fatal(err)
		}
		return text + "." + enc(sig)
	}
	s := &Server{googleClient: "site"}
	read := func(credential any) (*googleAccount, error) {
		return s.readGoogle(&request{Request: httptest.NewRequest("POST", "/api/google", nil), body: input{"credential": credential}})
	}

	good := token(key, nil, nil)
	g, err := read(good)
	if err != nil || g.ID != "42" || g.Email != "ann@example.com" || g.Name != "Ann" {
		t.Fatalf("a good token: %+v, %v", g, err)
	}
	parts := strings.Split(good, ".")
	changed := strings.Split(token(other, nil, object{"sub": "1"}), ".")
	for name, bad := range map[string]any{
		"nothing":          nil,
		"a number":         4.0,
		"text":             "a.b.c",
		"no signature":     parts[0] + "." + parts[1] + ".",
		"changed contents": parts[0] + "." + changed[1] + "." + parts[2],
		"another key":      token(other, nil, nil),
		"unknown key":      token(key, object{"kid": "two"}, nil),
		"alg none":         token(key, object{"alg": "none"}, nil),
		"alg HS256":        token(key, object{"alg": "HS256"}, nil),
		"another site":     token(key, nil, object{"aud": "other"}),
		"another issuer":   token(key, nil, object{"iss": "https://example.com"}),
		"no id":            token(key, nil, object{"sub": ""}),
		"expired":          token(key, nil, object{"iat": now - 7200, "exp": now - 3600}),
		"from the future":  token(key, nil, object{"iat": now + 3600, "exp": now + 7200}),
		"unverified email": token(key, nil, object{"email_verified": false}),
		"no verified flag": token(key, nil, object{"email_verified": nil}),
	} {
		var known *httpError
		if g, err := read(bad); g != nil || !errors.As(err, &known) || known.status < 400 || known.status > 403 {
			t.Errorf("%s was not refused properly: %+v, %v", name, g, err)
		}
	}
	if asked != 1 {
		t.Errorf("asked Google for its keys %d times", asked)
	}

	if err := s.confirmGoogle(&request{Request: httptest.NewRequest("POST", "/", nil), body: input{"credential": good}}, &member{GoogleID: "42"}); err != nil {
		t.Error("confirming:", err)
	}
	old := token(key, nil, object{"iat": now - 600})
	for name, c := range map[string]struct{ credential, id string }{"someone else": {good, "43"}, "an old token": {old, "42"}} {
		if err := s.confirmGoogle(&request{Request: httptest.NewRequest("POST", "/", nil), body: input{"credential": c.credential}}, &member{GoogleID: c.id}); err == nil {
			t.Errorf("%s could confirm", name)
		}
	}
	if _, err := (&Server{}).readGoogle(&request{body: input{}}); err == nil {
		t.Error("worked without a client ID")
	}
}
