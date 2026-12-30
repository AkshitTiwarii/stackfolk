// The Stackfolk API as a server of its own. `npm run dev` starts it together with the site.
// On Vercel the same routes run from api/index.go.
package main

import (
	"bufio"
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"stackfolk/backend/api"
)

// checkout is the site folder when running from the source code, or "" for a deployed binary.
func checkout() string {
	for _, dir := range []string{".", ".."} {
		if _, err := os.Stat(filepath.Join(dir, "backend", "main.go")); err == nil {
			abs, _ := filepath.Abs(dir)
			return abs
		}
	}
	return ""
}

// loadEnv reads KEY=value lines. Variables that are already set win.
func loadEnv(file string) {
	f, err := os.Open(file)
	if err != nil {
		return
	}
	defer f.Close()
	lines := bufio.NewScanner(f)
	for lines.Scan() {
		line := strings.TrimPrefix(strings.TrimSpace(strings.TrimPrefix(lines.Text(), "\uFEFF")), "export ")
		key, value, ok := strings.Cut(line, "=")
		key, value = strings.TrimSpace(key), strings.TrimSpace(value)
		if !ok || key == "" || strings.HasPrefix(key, "#") {
			continue
		}
		quoted := false
		if value != "" && strings.ContainsRune("\"'`", rune(value[0])) {
			if end := strings.IndexByte(value[1:], value[0]); end >= 0 {
				value, quoted = value[1:end+1], true
			}
		}
		if !quoted {
			value, _, _ = strings.Cut(value, "#")
			value = strings.TrimSpace(value)
		}
		if _, set := os.LookupEnv(key); !set {
			os.Setenv(key, value)
		}
	}
}

func env(keys ...string) string {
	for _, key := range keys {
		if v := os.Getenv(key); v != "" {
			return v
		}
	}
	return ""
}

func main() {
	if err := run(); err != nil {
		log.Fatal("[stackfolk-api] ", err)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	root := checkout()
	port := env("API_PORT")
	if root != "" {
		loadEnv(filepath.Join(root, ".env.local"))
		port = env("API_PORT")
	} else if port == "" {
		port = env("PORT") // set by most hosts
	}
	if port == "" {
		port = "5000"
	}

	handler, err := api.New(api.Config{
		MongoURI:      env("MONGODB_URI"),
		AdminPassword: env("ADMIN_PASSWORD"),
		TrustProxy:    env("TRUST_PROXY") != "",
		Turn:          api.Relay{URL: env("TURN_URL"), Username: env("TURN_USERNAME"), Password: env("TURN_PASSWORD")},
		GoogleClient:  env("GOOGLE_CLIENT_ID"),
		GiphyKey:      env("GIPHY_API_KEY"),
		TenorKey:      env("TENOR_API_KEY"),
	})
	if err != nil {
		return err
	}
	defer handler.Close(context.Background())
	if env("MONGODB_URI") == "" {
		log.Print("[stackfolk-api] MONGODB_URI is not set. Add it to .env.local; until then the API answers 503.")
	} else if err := handler.Connect(); err != nil {
		log.Print("[stackfolk-api] no database yet, trying again with the next request")
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	log.Printf("[stackfolk-api] http://localhost:%s · dashboard at http://localhost:5173/admin", port)

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	// Let requests that are under way finish
	grace, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return srv.Shutdown(grace)
}
