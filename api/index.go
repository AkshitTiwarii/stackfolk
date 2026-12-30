// Package handler is what Vercel runs for every /api request (see the rewrites in vercel.json).
package handler

import (
	"net/http"
	"os"
	"sync"

	"stackfolk/backend/api"
)

// Made once and kept between requests, so the database connection is reused.
var server = sync.OnceValues(func() (*api.Server, error) {
	return api.New(api.Config{
		MongoURI:      os.Getenv("MONGODB_URI"),
		AdminPassword: os.Getenv("ADMIN_PASSWORD"),
		Vercel:        true,
		Turn:          api.Relay{URL: os.Getenv("TURN_URL"), Username: os.Getenv("TURN_USERNAME"), Password: os.Getenv("TURN_PASSWORD")},
		GoogleClient:  os.Getenv("GOOGLE_CLIENT_ID"),
		GiphyKey:      os.Getenv("GIPHY_API_KEY"),
		TenorKey:      os.Getenv("TENOR_API_KEY"),
	})
})

func Handler(w http.ResponseWriter, r *http.Request) {
	s, err := server()
	if err != nil {
		http.Error(w, `{"error":"Something went wrong on our side. Please try again."}`, http.StatusInternalServerError)
		return
	}
	// The rewrite passes the address on as __path, in case r.URL only says /api
	q := r.URL.Query()
	if path := q.Get("__path"); path != "" {
		q.Del("__path")
		r.URL.Path, r.URL.RawPath, r.URL.RawQuery = "/api/"+path, "", q.Encode()
	}
	s.ServeHTTP(w, r)
}
