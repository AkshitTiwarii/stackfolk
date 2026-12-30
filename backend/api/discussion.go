package api

import (
	"context"
	"errors"
	"slices"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

func (c *community) role(id string) string {
	if id == c.OwnerID {
		return "owner"
	}
	switch c.Roles[id] {
	case "moderator", "muted":
		return c.Roles[id]
	default:
		return "member"
	}
}

func (c *community) canModerate(id string) bool {
	return c.role(id) == "owner" || c.role(id) == "moderator"
}

func (c *community) canPost(ch room, id string) bool {
	if ch.Locked {
		return id == c.OwnerID
	}
	if ch.Staff {
		return c.canModerate(id)
	}
	return c.role(id) != "muted"
}

func (s *Server) changeRole(r *request, m *member) error {
	ctx := r.Context()
	c, _, err := s.openRooms(ctx, r.id, m)
	if err != nil {
		return err
	}
	if m.ID != c.OwnerID {
		return fail(403, "Only the host can assign roles.")
	}
	role := str(r.body["role"])
	if !slices.Contains([]string{"moderator", "member", "muted"}, role) {
		return fail(400, "Choose a valid role.")
	}
	who, err := s.memberByHandle(ctx, str(r.body["handle"]))
	if err != nil {
		return err
	}
	if who.ID == c.OwnerID {
		return fail(403, "The host role cannot be changed.")
	}
	if _, err = s.roomPass(ctx, c, who); err != nil {
		return err
	}
	key := "roles." + who.ID
	set := bson.M{"live": "hall:" + newID()}
	change := bson.M{"$set": set}
	if role == "member" {
		change["$unset"] = bson.M{key: ""}
	} else {
		set[key] = role
	}
	if _, err = s.db.communities.UpdateOne(ctx, bson.M{"_id": c.ID, "ownerId": m.ID}, change); err != nil {
		return err
	}
	return r.json(200, object{"role": role})
}

func (s *Server) checkThread(ctx context.Context, communityID, name, id string, hidden []string) error {
	if !uuidShape.MatchString(id) {
		return fail(400, "Choose a valid thread.")
	}
	var root roomMessage
	err := s.db.roomMessages.FindOne(ctx, bson.M{"_id": id, "communityId": communityID, "room": name, "thread": nil, "authorId": bson.M{"$nin": hidden}}).Decode(&root)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return fail(404, "This thread is unavailable.")
	}
	return err
}

func (s *Server) replyCounts(ctx context.Context, communityID, name string, ids, hidden []string) (map[string]int, error) {
	cursor, err := s.db.roomMessages.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"communityId": communityID, "room": name, "thread": bson.M{"$in": ids}, "authorId": bson.M{"$nin": hidden}}},
		bson.M{"$group": bson.M{"_id": "$thread", "count": bson.M{"$sum": 1}}},
	})
	if err != nil {
		return nil, err
	}
	var rows []struct {
		ID    string `bson:"_id"`
		Count int    `bson:"count"`
	}
	if err = cursor.All(ctx, &rows); err != nil {
		return nil, err
	}
	counts := make(map[string]int, len(rows))
	for _, row := range rows {
		counts[row.ID] = row.Count
	}
	return counts, nil
}

var reactionEmoji = []string{
	"👍", "❤️", "😂", "🎉", "🔥", "👀", "🚀", "💡",
	"✨", "🙌", "💯", "🤔", "😅", "🥲", "😎", "🤝",
	"🙏", "🧠", "⚡", "🐛", "🎯", "🏆", "🛠️", "☕",
	"👏", "💪", "✅", "❌", "⏳", "😭", "🤯", "🥳",
	"🤩", "🫡", "🫶", "💀", "🤡", "👻", "💻", "📦",
	"🔗", "📌", "🔒", "🔓", "📣", "🎵", "🎨", "🌱",
	"🌟", "⭐", "💎", "🍀", "🌈", "☀️", "❄️", "🌙",
	"👎", "😮", "😢", "😡", "🧪", "🤭", "🤖", "🕹️",
}

func (v *roomMessage) reactionList(id string) []object {
	list := []object{}
	for _, emoji := range reactionEmoji {
		if ids := v.Reactions[emoji]; len(ids) > 0 {
			list = append(list, object{"emoji": emoji, "count": len(ids), "mine": slices.Contains(ids, id)})
		}
	}
	return list
}

func (s *Server) reactInRoom(r *request, m *member) error {
	ctx := r.Context()
	emoji := str(r.body["emoji"])
	active, ok := r.body["active"].(bool)
	if !ok || !slices.Contains(reactionEmoji, emoji) {
		return fail(400, "Choose a reaction.")
	}
	v, c, err := s.roomMessage(ctx, r.id, m)
	if err != nil {
		return err
	}
	if _, err = c.room(v.Room); err != nil {
		return err
	}
	if c.role(m.ID) == "muted" && active {
		return fail(403, "You have read-only access.")
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	if slices.Contains(hidden, v.AuthorID) {
		return fail(404, "Message unavailable.")
	}
	if _, err = s.rateLimit(ctx, "react:"+m.ID, 90, 1, "Please slow down."); err != nil {
		return err
	}
	op := "$pull"
	if active {
		op = "$addToSet"
	}
	res, err := s.db.roomMessages.UpdateOne(ctx, bson.M{"_id": v.ID}, bson.M{op: bson.M{"reactions." + emoji: m.ID}})
	if err != nil {
		return err
	}
	if res.MatchedCount == 0 {
		return fail(404, "Message unavailable.")
	}
	if res.ModifiedCount > 0 {
		if err = s.roomChanged(ctx, c.ID, v.Room); err != nil {
			return err
		}
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) eraseRoomActivity(ctx context.Context, id string) error {
	if err := s.removeVoiceMember(ctx, id, bson.M{}); err != nil {
		return err
	}
	role := "roles." + id
	if _, err := s.db.communities.UpdateMany(ctx, bson.M{role: bson.M{"$exists": true}}, bson.M{"$unset": bson.M{role: ""}}); err != nil {
		return err
	}
	pull := bson.M{}
	for _, emoji := range reactionEmoji {
		pull["reactions."+emoji] = id
	}
	if _, err := s.db.roomMessages.UpdateMany(ctx, bson.M{"reactions": bson.M{"$exists": true}}, bson.M{"$pull": pull}); err != nil {
		return err
	}
	// Removing a parent also removes its thread, including attached photos.
	var roots []string
	if err := s.db.roomMessages.Distinct(ctx, "_id", bson.M{"authorId": id, "thread": nil}).Decode(&roots); err != nil {
		return err
	}
	return s.clearRooms(ctx, bson.M{"$or": bson.A{bson.M{"authorId": id}, bson.M{"thread": bson.M{"$in": roots}}}})
}
