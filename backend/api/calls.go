package api

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Calls between two members. Sound and picture go straight from one browser to the other (WebRTC).
// The server only passes on the two descriptions that the browsers need to find each other.

const (
	ringSeconds = 45
	maxSDP      = 30_000
	gonePhone   = "That call is over."
)

type call struct {
	ID         string     `bson:"_id"`
	Chat       string     `bson:"chat"`
	From       string     `bson:"from"`
	To         string     `bson:"to"`
	Video      bool       `bson:"video"`
	Status     string     `bson:"status"` // ringing, live, ended
	Offer      string     `bson:"offer"`
	Answer     string     `bson:"answer"`
	CreatedAt  time.Time  `bson:"createdAt"`
	AnsweredAt *time.Time `bson:"answeredAt"`
}

func (c *call) kind() string {
	if c.Video {
		return "Video call"
	}
	return "Voice call"
}

func ringingSince() bson.M { return bson.M{"$gt": time.Now().Add(-ringSeconds * time.Second)} }

func readSDP(in input, key string) (string, error) {
	v := str(in[key])
	if !strings.HasPrefix(v, "v=0") || len(v) > maxSDP {
		return "", fail(400, "The call could not be set up. Please try again.")
	}
	return v, nil
}

// iceServers tells the browser how to find its own address, and which relay to use when there is no direct way.
func (s *Server) iceServers(r *request, _ *member) error {
	list := []object{{"urls": s.stun}}
	if s.turn.URL != "" {
		list = append(list, object{"urls": strings.Split(s.turn.URL, ","), "username": s.turn.Username, "credential": s.turn.Password})
	}
	return r.json(200, object{"iceServers": list})
}

func (s *Server) startCall(r *request, m *member) error {
	ctx := r.Context()
	offer, err := readSDP(r.body, "offer")
	if err != nil {
		return err
	}
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return fail(400, "You cannot call yourself.")
	}
	// Both have to know each other, because a call shows each side the other's network address
	a, err := s.access(ctx, m, who)
	if err != nil {
		return err
	}
	if !a.call {
		return fail(403, or(a.closed, "You can call "+who.Name+" once you have both written."))
	}
	if _, err := s.rateLimit(ctx, "call:"+m.ID, 12, 10, "You have called a lot. Please wait a few minutes."); err != nil {
		return err
	}
	n, err := s.db.calls.CountDocuments(ctx, bson.M{"from": who.ID, "to": m.ID, "status": "ringing", "createdAt": ringingSince()})
	if err != nil {
		return err
	}
	if n > 0 {
		return fail(409, who.Name+" is calling you right now. Answer that call.")
	}
	if _, err := s.db.calls.UpdateMany(ctx, bson.M{"from": m.ID, "status": "ringing"}, bson.M{"$set": bson.M{"status": "ended", "offer": ""}}); err != nil {
		return err
	}
	c := call{ID: newID(), Chat: chatID(m.ID, who.ID), From: m.ID, To: who.ID, Video: r.body.truthy("video"), Status: "ringing", Offer: offer, CreatedAt: time.Now()}
	if _, err := s.db.calls.InsertOne(ctx, c); err != nil {
		return err
	}
	return r.json(201, object{"id": c.ID})
}

// ringing is asked every few seconds by open pages, so it does as little as possible.
func (s *Server) ringing(r *request, m *member) error {
	ctx := r.Context()
	var c call
	err := s.db.calls.FindOne(ctx, bson.M{"to": m.ID, "status": "ringing", "createdAt": ringingSince()},
		options.FindOne().SetSort(bson.D{{Key: "createdAt", Value: -1}})).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return r.json(200, object{"call": nil})
	}
	if err != nil {
		return err
	}
	people, err := s.membersByID(ctx, []string{c.From})
	if err != nil {
		return err
	}
	from := people[c.From]
	if from == nil || from.Blocked {
		return r.json(200, object{"call": nil})
	}
	return r.json(200, object{"call": object{"id": c.ID, "video": c.Video, "person": from.card()}})
}

func (s *Server) ownCall(ctx context.Context, id string, m *member) (*call, error) {
	var c call
	err := s.db.calls.FindOne(ctx, bson.M{"_id": id, "$or": bson.A{bson.M{"from": m.ID}, bson.M{"to": m.ID}}}).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, gonePhone)
	}
	return &c, err
}

func (s *Server) readCall(r *request, m *member) error {
	c, err := s.ownCall(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	out := object{"status": c.Status}
	if c.Status == "ringing" && time.Since(c.CreatedAt) > (ringSeconds+10)*time.Second {
		out["status"] = "ended"
	} else if c.To == m.ID && c.Status == "ringing" {
		out["offer"] = c.Offer
	} else if c.From == m.ID && c.Status == "live" {
		out["answer"] = c.Answer
	}
	return r.json(200, out)
}

func (s *Server) answerCall(r *request, m *member) error {
	answer, err := readSDP(r.body, "answer")
	if err != nil {
		return err
	}
	done, err := s.db.calls.UpdateOne(r.Context(),
		bson.M{"_id": r.id, "to": m.ID, "status": "ringing", "createdAt": bson.M{"$gt": time.Now().Add(-(ringSeconds + 10) * time.Second)}},
		bson.M{"$set": bson.M{"status": "live", "answer": answer, "answeredAt": time.Now()}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(409, gonePhone)
	}
	return r.json(200, object{"ok": true})
}

// endCall is for hanging up, saying no and giving up. The first one to do it leaves a line in the conversation.
func (s *Server) endCall(r *request, m *member) error {
	ctx := r.Context()
	if _, err := s.ownCall(ctx, r.id, m); err != nil {
		return err
	}
	var c call
	err := s.db.calls.FindOneAndUpdate(ctx, bson.M{"_id": r.id, "status": bson.M{"$ne": "ended"}},
		bson.M{"$set": bson.M{"status": "ended", "offer": "", "answer": ""}}).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return r.json(200, object{"ok": true})
	}
	if err != nil {
		return err
	}
	now := time.Now().Truncate(time.Millisecond)
	v := message{ID: newID(), Chat: c.Chat, From: c.From, To: c.To, Text: c.kind() + ", not answered", Call: "missed", Read: m.ID == c.To, CreatedAt: now}
	if c.AnsweredAt != nil {
		v.Text, v.Call, v.Read = c.kind()+", "+howLong(now.Sub(*c.AnsweredAt)), "done", true
	}
	if _, err := s.db.messages.InsertOne(ctx, v); err != nil {
		return err
	}
	if _, err := s.db.chats.UpdateOne(ctx, bson.M{"_id": c.Chat}, bson.M{"$set": bson.M{"lastText": v.Text, "lastFrom": c.From, "lastAt": now}}); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

func howLong(d time.Duration) string {
	if d < time.Minute {
		return fmt.Sprintf("%d s", int(d.Seconds()))
	}
	return fmt.Sprintf("%d min", int(d.Minutes()))
}

/* ── Photos in conversations ── */

const (
	maxChatPhoto = 250 * 1024
	photosPerDay = 60
	roomScope    = "room:" // before the id of a community
)

// savePhoto keeps a photo that only the people in its scope can open: a conversation or a community.
func (s *Server) savePhoto(ctx context.Context, data, scope string, m *member) (string, error) {
	if len(data) > maxChatPhoto*4/3+4 {
		return "", failField(413, "That photo is too large.", "photo")
	}
	if _, err := s.rateLimit(ctx, "chat-photo:"+m.ID, photosPerDay, 24*60, "You have sent a lot of photos today. Please try again tomorrow."); err != nil {
		return "", err
	}
	im, err := decodeImage(input{"data": data})
	if err != nil {
		return "", err
	}
	im.OwnerID, im.Scope = m.ID, scope
	_, err = s.db.images.InsertOne(ctx, im)
	return im.ID, err
}

func (s *Server) sendPhoto(r *request, im *image) error {
	r.w.Header().Set("Content-Type", im.Type)
	r.w.Header().Set("Cache-Control", "private, max-age=86400")
	return r.raw(200, im.Data)
}

func (s *Server) privatePhoto(r *request, m *member) error {
	ctx := r.Context()
	im, err := s.readImage(ctx, r.id)
	if err != nil {
		return err
	}
	allowed := false
	if id, ok := strings.CutPrefix(im.Scope, roomScope); ok {
		var c community
		if err := s.db.communities.FindOne(ctx, bson.M{"_id": id}).Decode(&c); err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
			return err
		}
		_, err := s.roomPass(ctx, &c, m)
		var no *httpError
		if err != nil && !errors.As(err, &no) {
			return err
		}
		allowed = err == nil
	} else if im.Scope != "" {
		allowed = slices.Contains(strings.Split(im.Scope, ":"), m.ID)
	}
	if !allowed {
		return fail(404, "Picture not found.")
	}
	return s.sendPhoto(r, im)
}

// reportedPhoto shows the team a photo, but only one that a member sent in with a report.
func (s *Server) reportedPhoto(r *request) error {
	n, err := s.db.messageReports.CountDocuments(r.Context(), bson.M{"lines.photo": r.id})
	if err != nil {
		return err
	}
	if n == 0 {
		return fail(404, "Picture not found.")
	}
	im, err := s.readImage(r.Context(), r.id)
	if err != nil {
		return err
	}
	return s.sendPhoto(r, im)
}

// dropPhotos deletes photos whose messages are gone. One that was reported stays until the team has looked at it.
func (s *Server) dropPhotos(ctx context.Context, ids []string) error {
	for _, id := range ids {
		if id == "" {
			continue
		}
		used := int64(0)
		for _, q := range []struct {
			in  *mongo.Collection
			key string
		}{{s.db.messageReports, "lines.photo"}, {s.db.messages, "photo"}, {s.db.roomMessages, "photo"}} {
			n, err := q.in.CountDocuments(ctx, bson.M{q.key: id}, options.Count().SetLimit(1))
			if err != nil {
				return err
			}
			used += n
		}
		if used > 0 {
			continue
		}
		if _, err := s.db.images.DeleteOne(ctx, bson.M{"_id": id, "scope": bson.M{"$gt": ""}}); err != nil {
			return err
		}
	}
	return nil
}
