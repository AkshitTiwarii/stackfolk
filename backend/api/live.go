package api

import (
	"context"
	"fmt"
	"net/http"
	"sync"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Each API instance shares one MongoDB cursor across its open browsers.
// Only invalidations cross the stream. All data reads still check the
// session, membership, blocks and channel permissions on every request.
type liveHub struct {
	mu       sync.Mutex
	watching bool
	clients  map[chan string]string
}

func (s *Server) roomChanged(ctx context.Context, id, name string) error {
	_, err := s.db.communities.UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": bson.M{"live": name + ":" + newID()}})
	return err
}

func (h *liveHub) send(id, kind string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for ch, communityID := range h.clients {
		if id == "" || id == communityID {
			select {
			case ch <- kind:
			default:
			}
		}
	}
}

func (h *liveHub) notify(id string)       { h.send(id, "refresh") }
func (h *liveHub) notifyTyping(id string) { h.send(id, "typing") }

func (s *Server) watchRooms(ctx context.Context) {
	h := &s.live
	defer func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		for ch := range h.clients {
			close(ch)
		}
		h.clients = nil
		h.watching = false
	}()
	stream, err := s.db.communities.Watch(ctx, mongo.Pipeline{}, options.ChangeStream().SetMaxAwaitTime(time.Second))
	if err != nil {
		return
	}
	defer stream.Close(context.Background())
	// Resync after opening the cursor to cover writes between subscription and Watch.
	h.notify("")
	for {
		if stream.TryNext(ctx) {
			var event struct {
				Key struct {
					ID string `bson:"_id"`
				} `bson:"documentKey"`
			}
			if stream.Decode(&event) != nil {
				return
			}
			h.notify(event.Key.ID)
		} else if stream.Err() != nil || stream.ID() == 0 || ctx.Err() != nil {
			return
		}
		h.mu.Lock()
		idle := len(h.clients) == 0
		h.mu.Unlock()
		if idle {
			return
		}
	}
}

func (s *Server) liveRooms(r *request, m *member) error {
	c, _, err := s.openRooms(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	flush, ok := r.w.(http.Flusher)
	if !ok {
		return fail(503, "Streaming is unavailable.")
	}
	h := &s.live
	ch := make(chan string, 4)
	h.mu.Lock()
	if h.clients == nil {
		h.clients = make(map[chan string]string)
	}
	h.clients[ch] = c.ID
	if !h.watching {
		h.watching = true
		go s.watchRooms(context.Background())
	}
	h.mu.Unlock()
	defer func() { h.mu.Lock(); delete(h.clients, ch); h.mu.Unlock() }()
	r.w.Header().Set("Content-Type", "text/event-stream")
	r.w.Header().Set("X-Accel-Buffering", "no")
	fmt.Fprint(r.w, "retry: 900\ndata: ready\n\n")
	flush.Flush()
	// A bounded request works on the serverless entrypoint too. EventSource
	// reconnects, repeating auth and a full refresh to catch intervening writes.
	end := time.NewTimer(11 * time.Second)
	defer end.Stop()
	for {
		select {
		case <-r.Context().Done():
			return nil
		case <-end.C:
			return nil
		case kind, ok := <-ch:
			if !ok {
				fmt.Fprint(r.w, "retry: 15000\n\n")
				flush.Flush()
				return nil
			}
			if kind == "typing" {
				if _, err = fmt.Fprint(r.w, "event: typing\ndata: 1\n\n"); err != nil {
					return nil
				}
			} else if _, err = fmt.Fprint(r.w, "data: refresh\n\n"); err != nil {
				return nil
			}
			flush.Flush()
		}
	}
}
