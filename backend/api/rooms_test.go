package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"testing"
)

func TestChannelPermissions(t *testing.T) {
	c := community{OwnerID: "host", Roles: map[string]string{"mod": "moderator", "quiet": "muted"}}
	for _, tc := range []struct {
		id               string
		all, staff, host bool
	}{
		{"host", true, true, true},
		{"mod", true, true, false},
		{"member", true, false, false},
		{"quiet", false, false, false},
	} {
		for _, voice := range []bool{false, true} {
			if c.canPost(room{Voice: voice}, tc.id) != tc.all ||
				c.canPost(room{Voice: voice, Staff: true}, tc.id) != tc.staff ||
				c.canPost(room{Voice: voice, Locked: true}, tc.id) != tc.host ||
				c.canModerate(tc.id) != tc.staff {
				t.Errorf("incorrect permissions for %s, voice=%v", tc.id, voice)
			}
		}
	}
}

// Set STACKFOLK_TEST_MONGODB_URI to a local replica set. Each invocation
// creates its own random database and never uses the application's DB.
func TestCommunityAPI(t *testing.T) {
	uri := os.Getenv("STACKFOLK_TEST_MONGODB_URI")
	if uri == "" {
		t.Skip("needs a local MongoDB replica set")
	}
	u, err := url.Parse(uri)
	if err != nil || u.Scheme != "mongodb" || (u.Hostname() != "127.0.0.1" && u.Hostname() != "localhost") {
		t.Fatal("use a local replica set")
	}
	name := "rooms_test_" + newID()
	u.Path = "/" + name
	u.RawPath = ""
	if databaseName(u.String()) != name {
		t.Fatal("unexpected database")
	}
	password := newID()
	s, err := New(Config{MongoURI: u.String(), AdminPassword: password})
	if err != nil {
		t.Fatal(err)
	}
	if err = s.Connect(); err != nil {
		t.Fatal(err)
	}
	defer s.Close(context.Background())
	defer func() {
		if err := s.db.client.Database(name).Drop(context.Background()); err != nil {
			t.Error(err)
		}
	}()

	// Use the public HTTP routes and real session cookies throughout.
	cookies := map[string][]*http.Cookie{}
	call := func(user, method, path string, body object, status int) object {
		t.Helper()
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		r := httptest.NewRequest(method, "/api"+path, bytes.NewReader(b))
		r.Header.Set("Content-Type", "application/json")
		for _, c := range cookies[user] {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %s as %s: got %d, want %d: %s", method, path, user, w.Code, status, w.Body)
		}
		cookies[user] = append(cookies[user], w.Result().Cookies()...)
		var out object
		if err = json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	for _, user := range []string{"asha", "mira", "kaito"} {
		call(user, "POST", "/signup", object{"role": "professional", "title": "Engineer", "org": "Folk Lab", "name": user, "handle": user, "password": newID(), "email": user + "@example.com"}, 201)
	}
	call("asha", "POST", "/communities", object{"name": "Folk Lab", "country": "IN", "tagline": "Testing channels"}, 201)
	call("admin", "POST", "/admin/login", object{"password": password}, 200)
	all := call("admin", "GET", "/admin/communities", nil, 200)
	id := all["communities"].([]any)[0].(object)["id"].(string)
	call("admin", "PATCH", "/admin/communities/"+id, object{"status": "approved"}, 200)
	const hall = "/rooms/folk-lab"
	const chat = hall + "/messages"
	const join = "/communities/folk-lab/join"
	const role = hall + "/role"
	const voice = hall + "/voice"
	call("mira", "GET", hall, nil, 403)
	call("mira", "POST", join, object{}, 200)
	grant := object{"handle": "mira", "role": "moderator"}
	call("mira", "PUT", role, grant, 403)
	call("mira", "POST", chat, object{"room": "announcements", "text": "Hello"}, 403)
	post := call("asha", "POST", chat, object{"room": "general", "text": "Hi"}, 201)
	root := post["message"].(object)["id"].(string)
	msg := "/room-messages/" + root
	call("mira", "DELETE", msg, nil, 403)
	reply := object{"room": "general", "thread": root, "text": "Hello"}
	call("mira", "POST", chat, reply, 201)
	call("mira", "GET", chat+"?room=projects&thread="+root, nil, 404)
	reaction := object{"emoji": "🔥", "active": true}
	for range 2 {
		call("mira", "PUT", msg+"/reaction", reaction, 200)
	}
	list := call("mira", "GET", chat+"?room=general", nil, 200)["messages"].([]any)
	if len(list) != 1 || list[0].(object)["replies"] != float64(1) {
		t.Fatal("thread leaked or missing")
	}
	react := list[0].(object)["reactions"].([]any)[0].(object)
	if react["count"] != float64(1) || react["mine"] != true {
		t.Fatal("reaction was duplicated or lost")
	}
	call("asha", "PUT", role, object{"handle": "mira", "role": "muted"}, 200)
	call("mira", "DELETE", join, nil, 200)
	call("mira", "POST", join, object{}, 200)
	call("mira", "POST", chat, reply, 403)
	call("mira", "PUT", msg+"/reaction", reaction, 403)
	seat := object{"room": "lounge", "session": newID(), "action": "join"}
	call("mira", "POST", voice, seat, 403)
	call("asha", "PUT", role, grant, 200)
	call("mira", "POST", voice, seat, 200)
	seat["action"] = "sync"
	call("asha", "POST", voice, seat, 409)
	call("mira", "POST", voice, seat, 200)
	call("mira", "DELETE", msg, nil, 200)
	call("asha", "GET", chat+"?room=general&thread="+root, nil, 404)
	call("mira", "DELETE", join, nil, 200)
	call("mira", "POST", voice, seat, 403)
	call("mira", "POST", join, object{}, 200)
	if call("mira", "GET", hall, nil, 200)["role"] != "member" {
		t.Fatal("moderator privileges survived leaving")
	}
}
