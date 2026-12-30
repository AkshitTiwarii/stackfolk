package api

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// A short-lived signalling mailbox per channel. Audio stays between browsers.
// Each member may hold one seat. A second tab cannot impersonate another member.
const voiceCapacity = 6
const voiceLease = 20 * time.Second

type voiceSignal struct {
	Type string `json:"type"`
	SDP  string `json:"sdp"`
}
type voiceSeat struct {
	MemberID string `bson:"memberId"`
	Session  string
	Name     string
	Handle   string
	Muted    bool
	Seen     time.Time
	Inbox    map[string]voiceSignal
}
type voiceState struct {
	ID          string `bson:"_id"`
	CommunityID string `bson:"communityId"`
	Room        string
	UpdatedAt   time.Time `bson:"updatedAt"`
	Seats       []voiceSeat
}

func (s *Server) voiceRoom(r *request, m *member) error {
	ctx := r.Context()
	c, _, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	ch, err := c.room(str(r.body["room"]))
	if err != nil {
		return err
	}
	action, session := str(r.body["action"]), str(r.body["session"])
	if !ch.Voice || !uuidShape.MatchString(session) || !slices.Contains([]string{"join", "sync", "signal", "leave"}, action) {
		return fail(400, "Invalid voice request.")
	}
	if action != "leave" && !c.canPost(ch, m.ID) {
		return fail(403, "You cannot join this voice channel.")
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	id := c.ID + ":" + ch.Name
	key := bson.M{"_id": id}
	if action == "join" {
		if _, err = s.rateLimit(ctx, "voice:"+m.ID, 30, 1, "Please wait before rejoining."); err != nil {
			return err
		}
		initial := voiceState{ID: id, CommunityID: c.ID, Room: ch.Name, UpdatedAt: time.Now()}
		if _, err = s.db.voiceRooms.UpdateOne(ctx, key, bson.M{"$setOnInsert": initial}, options.UpdateOne().SetUpsert(true)); err != nil {
			return err
		}
	}
	var peers []object
	err = s.db.transaction(ctx, func(ctx context.Context) error {
		var state voiceState
		if err := s.db.voiceRooms.FindOne(ctx, key).Decode(&state); err != nil {
			if errors.Is(err, mongo.ErrNoDocuments) {
				return fail(409, "Voice session ended. Please rejoin.")
			}
			return err
		}
		now := time.Now()
		state.Seats = slices.DeleteFunc(state.Seats, func(v voiceSeat) bool {
			return now.Sub(v.Seen) > voiceLease || !c.canPost(ch, v.MemberID) || (v.MemberID == m.ID && (action == "join" || (action == "leave" && session == v.Session)))
		})
		for i := range state.Seats {
			v := &state.Seats[i]
			if action != "leave" && slices.Contains(hidden, v.MemberID) {
				return fail(403, "A block prevents you from sharing this channel.")
			}
			if v.Session == session && v.MemberID != m.ID {
				return fail(409, "Invalid session.")
			}
			for from := range v.Inbox {
				if !slices.ContainsFunc(state.Seats, func(p voiceSeat) bool { return p.Session == from }) {
					delete(v.Inbox, from)
				}
			}
		}
		if action == "join" {
			if len(state.Seats) >= voiceCapacity {
				return fail(409, "All six seats are taken. Try again later.")
			}
			state.Seats = append(state.Seats, voiceSeat{MemberID: m.ID, Session: session, Handle: m.Handle, Name: m.Name})
		}
		if action != "leave" {
			index := slices.IndexFunc(state.Seats, func(p voiceSeat) bool { return p.MemberID == m.ID && p.Session == session })
			if index < 0 {
				return fail(409, "Voice session ended. Please rejoin.")
			}
			me := &state.Seats[index]
			me.Seen = now
			if action != "signal" {
				me.Muted = r.body.truthy("muted")
			}
			peers = []object{}
			for _, p := range state.Seats {
				if p.Session == session {
					continue
				}
				peer := object{"handle": p.Handle, "name": p.Name, "session": p.Session, "muted": p.Muted}
				if signal, ok := me.Inbox[p.Session]; ok {
					peer["signal"] = signal
				}
				peers = append(peers, peer)
			}
			if action == "signal" {
				to := str(r.body["to"])
				kind := "offer"
				if session > to {
					kind = "answer"
				}
				sdp := str(r.body["sdp"])
				if to == session || str(r.body["type"]) != kind || len(sdp) > 32768 || !strings.HasPrefix(sdp, "v=0") {
					return fail(400, "Invalid voice signal.")
				}
				target := slices.IndexFunc(state.Seats, func(p voiceSeat) bool { return p.Session == to })
				if target < 0 {
					return fail(410, "The member left voice.")
				}
				recipient := &state.Seats[target]
				if recipient.Inbox == nil {
					recipient.Inbox = map[string]voiceSignal{}
				}
				recipient.Inbox[session] = voiceSignal{kind, sdp}
			}
		}
		state.UpdatedAt = now
		_, err := s.db.voiceRooms.ReplaceOne(ctx, key, state)
		return err
	})
	if err != nil {
		return err
	}
	if action == "join" || action == "leave" {
		if err := s.roomChanged(ctx, c.ID, ch.Name); err != nil {
			return err
		}
	}
	return r.json(200, object{"peers": peers})
}

// The sidebar only needs display names, never session IDs or SDP.
func (s *Server) voiceRoster(ctx context.Context, c *community, viewer string, hidden []string) (map[string][]string, error) {
	active, err := find[voiceState](ctx, s.db.voiceRooms, bson.M{"communityId": c.ID, "updatedAt": bson.M{"$gt": time.Now().Add(-voiceLease)}}, options.Find().SetProjection(bson.M{"seats.inbox": 0}))
	if err != nil {
		return nil, err
	}
	roster := map[string][]string{}
	for _, state := range active {
		ch, err := c.room(state.Room)
		if err != nil || !ch.Voice || !c.canPost(ch, viewer) {
			continue
		}
		for _, v := range state.Seats {
			if time.Since(v.Seen) < voiceLease && c.canPost(ch, v.MemberID) && !slices.Contains(hidden, v.MemberID) {
				roster[ch.Name] = append(roster[ch.Name], v.Name)
			}
		}
	}
	return roster, nil
}

func (s *Server) removeVoiceMember(ctx context.Context, id string, filter bson.M) error {
	filter["seats.memberId"] = id
	_, err := s.db.voiceRooms.UpdateMany(ctx, filter, bson.M{"$pull": bson.M{"seats": bson.M{"memberId": id}}})
	return err
}
