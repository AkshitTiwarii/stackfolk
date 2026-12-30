package api

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Community channels share the same membership and posting rules.

const (
	maxRooms     = 12
	onlineWithin = 150 * time.Second // open pages report every minute
)

type room struct {
	Voice    bool   `bson:"voice,omitempty" json:"voice"`
	Staff    bool   `bson:"staff,omitempty" json:"staff"`
	Name     string `bson:"name" json:"name"`
	Locked   bool   `bson:"locked" json:"locked"`
	Category string `bson:"category,omitempty" json:"category,omitempty"`
}

type lastPost struct {
	At time.Time `bson:"at"`
	By string    `bson:"by"`
}

type roomMessage struct {
	Thread      string              `bson:"thread,omitempty"`
	Reactions   map[string][]string `bson:"reactions,omitempty"`
	ID          string              `bson:"_id"`
	CommunityID string              `bson:"communityId"`
	Room        string              `bson:"room"`
	AuthorID    string              `bson:"authorId"`
	Text        string              `bson:"text"`
	Photo       string              `bson:"photo,omitempty"`
	Media       *chatMedia          `bson:"media,omitempty"`
	CreatedAt   time.Time           `bson:"createdAt"`
}

var firstRooms = []room{
	{Name: "announcements", Locked: true, Category: "Information"},
	{Name: "general", Category: "Text"},
	{Name: "projects", Category: "Text"},
	{Name: "help", Category: "Text"},
	{Name: "lounge", Voice: true, Category: "Voice"},
}

func (c *community) rooms() []room {
	if len(c.Rooms) == 0 {
		return firstRooms
	}
	return c.Rooms
}

func (c *community) room(name string) (room, error) {
	for _, r := range c.rooms() {
		if r.Name == name {
			return r, nil
		}
	}
	return room{}, fail(404, "That channel is not here any more.")
}

// roomPass lets in people who joined, and the owner.
func (s *Server) roomPass(ctx context.Context, c *community, m *member) (*joined, error) {
	if c.Status != "approved" {
		return nil, fail(404, noCommunity)
	}
	var j joined
	err := s.db.joined.FindOne(ctx, bson.M{"_id": c.ID + ":" + m.ID}).Decode(&j)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(403, "Join this community to see its channels.")
	}
	return &j, err
}

func (s *Server) openRooms(ctx context.Context, slug string, m *member) (*community, *joined, error) {
	c, err := s.communityBySlug(ctx, slug)
	if err != nil {
		return nil, nil, err
	}
	j, err := s.roomPass(ctx, c, m)
	return c, j, err
}

// listRooms is the left and right side of the page: channels with news, and who is here.
func (s *Server) listRooms(r *request, m *member) error {
	ctx := r.Context()
	c, j, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	roster, err := s.voiceRoster(ctx, c, m.ID, hidden)
	if err != nil {
		return err
	}
	rooms := []object{}
	for _, x := range c.rooms() {
		since := j.CreatedAt
		if seen, ok := j.Seen[x.Name]; ok {
			since = seen
		}
		last := c.RoomLast[x.Name]
		rooms = append(rooms, object{"name": x.Name, "category": x.Category, "locked": x.Locked, "staff": x.Staff, "voice": x.Voice, "participants": roster[x.Name], "canWrite": c.canPost(x, m.ID), "news": last.By != "" && last.By != m.ID && last.At.After(since)})
	}
	in, err := find[joined](ctx, s.db.joined, bson.M{"communityId": c.ID}, options.Find().SetSort(bson.M{"createdAt": 1}).SetLimit(500))
	if err != nil {
		return err
	}
	ids := make([]string, len(in))
	for i := range in {
		ids[i] = in[i].MemberID
	}
	found, err := s.membersByID(ctx, ids)
	if err != nil {
		return err
	}
	online, offline := []object{}, []object{}
	for _, id := range ids {
		p := found[id]
		if p == nil || p.Blocked || slices.Contains(hidden, id) {
			continue
		}
		here := p.ID == m.ID || (p.SeenAt != nil && time.Since(*p.SeenAt) < onlineWithin)
		card := object{"handle": p.Handle, "name": p.Name, "avatar": p.Avatar, "online": here, "role": c.role(p.ID), "owner": p.ID == c.OwnerID}
		if here {
			online = append(online, card)
		} else {
			offline = append(offline, card)
		}
	}
	return r.json(200, object{"role": c.role(m.ID), "rooms": rooms, "people": append(online, offline...), "online": len(online), "mine": c.OwnerID == m.ID})
}

func roomMessageJSON(v *roomMessage, by *member, viewer *member, owner bool) object {
	out := object{"id": v.ID, "thread": v.Thread, "reactions": v.reactionList(viewer.ID), "text": v.Text, "photo": v.Photo, "at": iso(&v.CreatedAt), "author": by.card(), "mine": v.AuthorID == viewer.ID,
		"canDelete": owner || v.AuthorID == viewer.ID}
	if v.Media != nil {
		out["media"] = v.Media
	}
	return out
}

func (s *Server) readRoom(r *request, m *member) error {
	ctx, q := r.Context(), r.URL.Query()
	c, j, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	in, err := c.room(q.Get("room"))
	if err != nil {
		return err
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	if in.Voice {
		return fail(400, "Choose a text channel.")
	}
	thread := q.Get("thread")
	filter := bson.M{"communityId": c.ID, "room": in.Name, "authorId": bson.M{"$nin": hidden}, "thread": nil}
	if thread != "" {
		if err := s.checkThread(ctx, c.ID, in.Name, thread, hidden); err != nil {
			return err
		}
		filter["thread"] = thread
	}
	before := q.Get("before")
	if before != "" {
		if !uuidShape.MatchString(before) {
			return fail(400, "That request could not be read.")
		}
		var first roomMessage
		filter["_id"] = before
		err := s.db.roomMessages.FindOne(ctx, filter).Decode(&first)
		delete(filter, "_id")
		if errors.Is(err, mongo.ErrNoDocuments) {
			return fail(404, "That message is not here any more.")
		}
		if err != nil {
			return err
		}
		filter["$or"] = bson.A{bson.M{"createdAt": bson.M{"$lt": first.CreatedAt}}, bson.M{"createdAt": first.CreatedAt, "_id": bson.M{"$lt": before}}}
	}
	limit, _ := strconv.Atoi(q.Get("limit"))
	limit = min(500, max(limit, messagesPage))
	list, err := find[roomMessage](ctx, s.db.roomMessages, filter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(int64(limit+1)))
	if err != nil {
		return err
	}
	more := len(list) > limit
	if more {
		list = list[:limit]
	}
	slices.Reverse(list)
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].AuthorID
	}
	people, err := s.membersByID(ctx, ids)
	if err != nil {
		return err
	}
	counts := map[string]int{}
	if thread == "" && len(list) > 0 {
		keys := make([]string, len(list))
		for i := range list {
			keys[i] = list[i].ID
		}
		counts, err = s.replyCounts(ctx, c.ID, in.Name, keys, hidden)
		if err != nil {
			return err
		}
	}
	out := []object{}
	for i := range list {
		if by := people[list[i].AuthorID]; by != nil && !by.Blocked {
			msg := roomMessageJSON(&list[i], by, m, c.canModerate(m.ID))
			msg["replies"] = counts[list[i].ID]
			out = append(out, msg)
		}
	}
	if last, ok := c.RoomLast[in.Name]; ok && before == "" && thread == "" && j.Seen[in.Name].Before(last.At) {
		if _, err := s.db.joined.UpdateOne(ctx, bson.M{"_id": c.ID + ":" + m.ID}, bson.M{"$max": bson.M{"seen." + in.Name: last.At}}); err != nil {
			return err
		}
	}
	return r.json(200, object{"messages": out, "more": more, "canWrite": c.canPost(in, m.ID)})
}

func (s *Server) writeInRoom(r *request, m *member) error {
	ctx := r.Context()
	text, err := readMessage(r.body)
	if err != nil {
		return err
	}
	media, err := readChatMedia(r.body)
	if err != nil {
		return err
	}
	c, _, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	in, err := c.room(str(r.body["room"]))
	if err != nil {
		return err
	}
	if in.Voice || !c.canPost(in, m.ID) {
		return fail(403, "You cannot post in this channel.")
	}
	thread := str(r.body["thread"])
	if _, err := s.rateLimit(ctx, "message:"+m.ID, 40, 5, "You are writing very fast. Take a short break and try again."); err != nil {
		return err
	}
	v := roomMessage{Thread: thread, ID: newID(), CommunityID: c.ID, Room: in.Name, AuthorID: m.ID, Text: text, Media: media}
	if photo := str(r.body["photo"]); photo != "" {
		if v.Photo, err = s.savePhoto(ctx, photo, roomScope+c.ID, m); err != nil {
			return err
		}
	}
	v.CreatedAt = time.Now().Truncate(time.Millisecond)
	// Serialize channel changes, parent deletion and sending a reply via
	// the community document, so a concurrent delete cannot orphan a thread.
	err = s.db.transaction(ctx, func(tx context.Context) error {
		current, _, err := s.openRooms(tx, r.id, m)
		if err != nil {
			return err
		}
		if current.ID != c.ID {
			return fail(404, noCommunity)
		}
		ch, err := current.room(in.Name)
		if err != nil {
			return err
		}
		if ch.Voice || !current.canPost(ch, m.ID) {
			return fail(403, "You cannot post in this channel.")
		}
		if thread != "" {
			hidden, err := s.blockedWith(tx, m.ID)
			if err != nil {
				return err
			}
			if err := s.checkThread(tx, c.ID, in.Name, thread, hidden); err != nil {
				return err
			}
		}
		if _, err := s.db.roomMessages.InsertOne(tx, v); err != nil {
			return err
		}
		_, err = s.db.communities.UpdateOne(tx, bson.M{"_id": c.ID}, bson.M{"$set": bson.M{"live": in.Name + ":" + newID(), "roomLast." + in.Name: lastPost{v.CreatedAt, m.ID}}})
		return err
	})
	if err != nil {
		if v.Photo != "" {
			_ = s.dropPhotos(ctx, []string{v.Photo})
		}
		return err
	}
	s.typing.clear(roomTypingKey(c.ID, in.Name, thread), m.ID)
	s.live.notifyTyping(c.ID)
	return r.json(201, object{"message": roomMessageJSON(&v, m, m, c.OwnerID == m.ID)})
}

// roomMessage finds a message in a community that the member is in.
func (s *Server) roomMessage(ctx context.Context, id string, m *member) (*roomMessage, *community, error) {
	gone := fail(404, "That message is not here any more.")
	var v roomMessage
	err := s.db.roomMessages.FindOne(ctx, bson.M{"_id": id}).Decode(&v)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil, gone
	}
	if err != nil {
		return nil, nil, err
	}
	var c community
	err = s.db.communities.FindOne(ctx, bson.M{"_id": v.CommunityID}).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil, gone
	}
	if err != nil {
		return nil, nil, err
	}
	_, err = s.roomPass(ctx, &c, m)
	return &v, &c, err
}

func (s *Server) deleteRoomMessage(r *request, m *member) error {
	ctx := r.Context()
	err := s.db.transaction(ctx, func(tx context.Context) error {
		v, c, err := s.roomMessage(tx, r.id, m)
		if err != nil {
			return err
		}
		if v.AuthorID != m.ID && !c.canModerate(m.ID) {
			return fail(403, "You can only delete your own messages.")
		}
		if err := s.clearRooms(tx, bson.M{"communityId": c.ID, "$or": bson.A{bson.M{"_id": v.ID}, bson.M{"thread": v.ID}}}); err != nil {
			return err
		}
		return s.roomChanged(tx, c.ID, v.Room)
	})
	if err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) reportRoomMessage(r *request, m *member) error {
	ctx := r.Context()
	if _, err := s.rateLimit(ctx, "report:"+m.ID, 20, 60, "You have sent a lot of reports. Please try again later."); err != nil {
		return err
	}
	v, c, err := s.roomMessage(ctx, r.id, m)
	if err != nil {
		return err
	}
	if v.AuthorID == m.ID {
		return fail(400, "This is your own message.")
	}
	// Further reports about the same person are added to the first one
	_, err = s.db.messageReports.UpdateOne(ctx, bson.M{"_id": m.ID + ":" + v.AuthorID + ":room"}, bson.M{
		"$set":  bson.M{"memberId": m.ID, "aboutId": v.AuthorID, "reason": r.body.text("reason", 300), "place": c.Name + " #" + v.Room, "createdAt": time.Now()},
		"$push": bson.M{"lines": bson.M{"$each": bson.A{line{true, v.Text, v.Photo}}, "$slice": -reportedLast}},
	}, options.UpdateOne().SetUpsert(true))
	if err != nil {
		return err
	}
	return r.json(201, object{"ok": true})
}

// saveRooms replaces the list of channels. What was written in a removed channel is deleted.
func (s *Server) saveRooms(r *request, m *member) error {
	ctx := r.Context()
	c, err := s.ownCommunity(ctx, r.id, m)
	if err != nil {
		return err
	}
	raw, _ := r.body["rooms"].([]any)
	if len(raw) == 0 || len(raw) > maxRooms {
		return failField(400, fmt.Sprintf("A community has 1 to %d channels.", maxRooms), "rooms")
	}
	rooms, names := []room{}, []string{}
	for _, v := range raw {
		in, _ := v.(map[string]any)
		name := slugify(str(in["name"]))
		if len(name) < 2 || len(name) > 24 {
			return failField(400, "A channel name has 2 to 24 letters or numbers, with letters from A to Z.", "rooms")
		}
		if slices.Contains([]string{"edit", "event"}, name) { // addresses of other pages
			return failField(409, "Please choose another name than “"+name+"”.", "rooms")
		}
		if slices.Contains(names, name) {
			return failField(409, "There are two channels called “"+name+"”.", "rooms")
		}
		names = append(names, name)
		x := room{Name: name, Category: cut(trim(str(in["category"])), 24), Locked: input(in).truthy("locked"), Staff: input(in).truthy("staff"), Voice: input(in).truthy("voice")}
		if old, e := c.room(name); e == nil && old.Voice != x.Voice {
			return fail(409, "Create a new channel to change its type.")
		}
		rooms = append(rooms, x)
	}
	unset := bson.M{}
	for name := range c.RoomLast {
		if !slices.Contains(names, name) {
			unset["roomLast."+name] = ""
		}
	}
	change := bson.M{"$set": bson.M{"rooms": rooms, "live": "hall:" + newID()}}
	if len(unset) > 0 {
		change["$unset"] = unset
	}
	if _, err := s.db.communities.UpdateOne(ctx, bson.M{"_id": c.ID}, change); err != nil {
		return err
	}
	if err := s.clearRooms(ctx, bson.M{"communityId": c.ID, "room": bson.M{"$nin": names}}); err != nil {
		return err
	}
	if _, err := s.db.voiceRooms.DeleteMany(ctx, bson.M{"communityId": c.ID, "room": bson.M{"$nin": names}}); err != nil {
		return err
	}
	return r.json(200, object{"rooms": rooms})
}

// clearRooms deletes messages in channels, with their photos.
func (s *Server) clearRooms(ctx context.Context, filter bson.M) error {
	var photos []string
	if err := s.db.roomMessages.Distinct(ctx, "photo", filter).Decode(&photos); err != nil {
		return err
	}
	if _, err := s.db.roomMessages.DeleteMany(ctx, filter); err != nil {
		return err
	}
	return s.dropPhotos(ctx, photos)
}
