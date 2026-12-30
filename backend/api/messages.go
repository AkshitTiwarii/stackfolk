package api

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Finding builders in a city, and private messages between two members.
// To keep strangers from flooding anyone, the first message is a request: the sender can write again
// only after the other person has answered or follows them.

const (
	maxMessage   = 1000
	messagesPage = 50
	buildersPage = 30
	reportedLast = 20 // messages the team sees with a report
)

type chat struct {
	ID       string    `bson:"_id"` // both member ids, sorted
	Members  []string  `bson:"members"`
	Open     bool      `bson:"open"` // both have written
	LastText string    `bson:"lastText"`
	LastFrom string    `bson:"lastFrom"`
	LastAt   time.Time `bson:"lastAt"`
}

type message struct {
	ID        string     `bson:"_id"`
	Chat      string     `bson:"chat"`
	From      string     `bson:"from"`
	To        string     `bson:"to"`
	Text      string     `bson:"text"`
	Photo     string     `bson:"photo,omitempty"` // id of a private picture
	Media     *chatMedia `bson:"media,omitempty"` // validated sticker or GIF
	Call      string     `bson:"call,omitempty"`  // "missed" or "done" for the line a call leaves behind
	Read      bool       `bson:"read"`
	CreatedAt time.Time  `bson:"createdAt"`
}

// messageReport keeps a copy of what was said, for the team.
type messageReport struct {
	ID        string    `bson:"_id"` // reporter:reported
	MemberID  string    `bson:"memberId"`
	AboutID   string    `bson:"aboutId"`
	Reason    string    `bson:"reason"`
	Lines     []line    `bson:"lines"`
	Place     string    `bson:"place,omitempty"` // the channel, when it was not a private message
	CreatedAt time.Time `bson:"createdAt"`
}

type line struct {
	Theirs bool   `bson:"theirs" json:"theirs"` // written by the reported member
	Text   string `bson:"text" json:"text"`
	Photo  string `bson:"photo" json:"photo"`
}

func chatID(a, b string) string { return min(a, b) + ":" + max(a, b) }

/* ── Builders in a place ── */

func (s *Server) updatePlace(r *request, m *member) error {
	city, country, err := readPlace(r.body)
	if err != nil {
		return err
	}
	if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"city": city, "country": country}}); err != nil {
		return err
	}
	m.City, m.Country = city, country
	return r.json(200, object{"user": m.own()})
}

// builders counts the members who said they live somewhere. Who they are is only for other members.
func (s *Server) builders(r *request) error {
	ctx, q := r.Context(), r.URL.Query()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	city, country, err := readPlace(input{"city": q.Get("city"), "country": q.Get("country")})
	if err != nil {
		return err
	}
	if country == "" {
		return failField(400, "Choose a country from the list.", "country")
	}
	hidden := []string{}
	if viewer != nil {
		if hidden, err = s.blockedWith(ctx, viewer.ID); err != nil {
			return err
		}
	}
	filter := bson.M{"country": country, "blocked": false, "_id": bson.M{"$nin": hidden}}
	cursor, err := s.db.members.Aggregate(ctx, bson.A{
		bson.M{"$match": filter},
		bson.M{"$group": bson.M{"_id": "$city", "n": bson.M{"$sum": 1}}},
		bson.M{"$sort": bson.D{{Key: "n", Value: -1}, {Key: "_id", Value: 1}}},
	})
	if err != nil {
		return err
	}
	cities := []struct {
		City     string `bson:"_id" json:"city"`
		Builders int    `bson:"n" json:"builders"`
	}{}
	if err := cursor.All(ctx, &cities); err != nil {
		return err
	}
	inCountry, total := 0, 0
	for _, c := range cities {
		inCountry += c.Builders
		if c.City == city {
			total = c.Builders
		}
	}
	if city == "" {
		total = inCountry
	} else {
		filter["city"] = city
	}
	out := object{"total": total, "inCountry": inCountry, "cities": cities, "people": nil, "more": false}
	if viewer == nil {
		return r.json(200, out)
	}
	page, _ := strconv.Atoi(q.Get("page"))
	page = min(max(page, 0), 1000)
	list, err := find[member](ctx, s.db.members, filter,
		options.Find().SetSort(bson.D{{Key: "earned", Value: -1}, {Key: "handle", Value: 1}}).SetSkip(int64(page*buildersPage)).SetLimit(buildersPage+1))
	if err != nil {
		return err
	}
	if len(list) > buildersPage {
		list, out["more"] = list[:buildersPage], true
	}
	people, err := s.peopleFor(ctx, viewer, list)
	if err != nil {
		return err
	}
	out["people"] = people
	return r.json(200, out)
}

// peopleFor describes members to another member, with who follows whom between them.
func (s *Server) peopleFor(ctx context.Context, viewer *member, list []member) ([]object, error) {
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	follows, err := find[follow](ctx, s.db.follows, bson.M{"$or": bson.A{
		bson.M{"from": viewer.ID, "to": bson.M{"$in": ids}}, bson.M{"to": viewer.ID, "from": bson.M{"$in": ids}},
	}})
	if err != nil {
		return nil, err
	}
	has := func(from, to string) bool {
		return slices.ContainsFunc(follows, func(f follow) bool { return f.From == from && f.To == to })
	}
	people := []object{}
	for _, m := range list {
		level, _ := levelOf(m.Earned)
		if m.ID == officialID {
			level.Name = "Official"
		}
		people = append(people, object{"handle": m.Handle, "name": m.Name, "avatar": m.Avatar, "bio": cut(m.Bio, 240), "headline": m.Headline, "badge": m.wornBadge(), "stack": m.Stack, "city": m.City,
			"level": level.Name, "founder": m.Founder, "mine": m.ID == viewer.ID, "followed": has(viewer.ID, m.ID), "followsYou": has(m.ID, viewer.ID)})
	}
	return people, nil
}

// followList is everyone who follows a member, or whom that member follows.
func (s *Server) followList(r *request, viewer *member) error {
	ctx := r.Context()
	of, err := s.followable(ctx, r.id)
	if err != nil {
		return err
	}
	hidden, err := s.blockedWith(ctx, viewer.ID)
	if err != nil {
		return err
	}
	near, far := "to", "from" // followers
	if strings.HasSuffix(strings.TrimRight(r.URL.Path, "/"), "/following") {
		near, far = far, near
	}
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	page = min(max(page, 0), 1000)
	list, err := find[follow](ctx, s.db.follows, bson.M{near: of.ID, far: bson.M{"$nin": hidden}},
		options.Find().SetSort(bson.M{"_id": 1}).SetSkip(int64(page*buildersPage)).SetLimit(buildersPage+1))
	if err != nil {
		return err
	}
	more := len(list) > buildersPage
	if more {
		list = list[:buildersPage]
	}
	ids := make([]string, len(list))
	for i, f := range list {
		ids[i] = f.From
		if far == "to" {
			ids[i] = f.To
		}
	}
	found, err := s.membersByID(ctx, ids)
	if err != nil {
		return err
	}
	found[officialID] = officialMember()
	members := []member{}
	for _, id := range ids {
		if m := found[id]; m != nil && !m.Blocked {
			members = append(members, *m)
		}
	}
	people, err := s.peopleFor(ctx, viewer, members)
	if err != nil {
		return err
	}
	return r.json(200, object{"person": of.card(), "people": people, "more": more})
}

/* ── Blocking another member ── */

// blockedWith lists everyone the member blocked or was blocked by.
func (s *Server) blockedWith(ctx context.Context, id string) ([]string, error) {
	list, err := find[follow](ctx, s.db.blocks, bson.M{"$or": bson.A{bson.M{"from": id}, bson.M{"to": id}}})
	out := []string{}
	for _, b := range list {
		if b.From == id {
			out = append(out, b.To)
		} else {
			out = append(out, b.From)
		}
	}
	return out, err
}

// blocks tells whether a blocked b, and whether b blocked a.
func (s *Server) blocks(ctx context.Context, a, b string) (mine, theirs bool, err error) {
	list, err := find[follow](ctx, s.db.blocks, bson.M{"_id": bson.M{"$in": bson.A{a + ":" + b, b + ":" + a}}})
	for _, x := range list {
		mine, theirs = mine || x.From == a, theirs || x.From == b
	}
	return mine, theirs, err
}

// shutOut blocks another member, or undoes that. Neither follows the other afterwards.
func (s *Server) shutOut(r *request, m *member) error {
	ctx := r.Context()
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return fail(400, "You cannot block yourself.")
	}
	id := m.ID + ":" + who.ID
	if r.Method == "DELETE" {
		if _, err := s.db.blocks.DeleteOne(ctx, bson.M{"_id": id}); err != nil {
			return err
		}
		return r.json(200, object{"blocked": false})
	}
	if _, err := s.db.blocks.InsertOne(ctx, follow{id, m.ID, who.ID}); err != nil && !mongo.IsDuplicateKeyError(err) {
		return err
	}
	if _, err := s.db.follows.DeleteMany(ctx, bson.M{"_id": bson.M{"$in": bson.A{id, who.ID + ":" + m.ID}}}); err != nil {
		return err
	}
	if _, err := s.db.calls.UpdateMany(ctx, bson.M{"chat": chatID(m.ID, who.ID), "status": "ringing"}, bson.M{"$set": bson.M{"status": "ended", "offer": ""}}); err != nil {
		return err
	}
	if _, err := s.db.messages.UpdateMany(ctx, bson.M{"to": m.ID, "from": who.ID, "read": false}, bson.M{"$set": bson.M{"read": true}}); err != nil {
		return err
	}
	return r.json(200, object{"blocked": true})
}

/* ── Messages ── */

func (s *Server) chats(r *request, m *member) error {
	ctx := r.Context()
	list, err := find[chat](ctx, s.db.chats, bson.M{"members": m.ID}, options.Find().SetSort(bson.D{{Key: "lastAt", Value: -1}}).SetLimit(100))
	if err != nil {
		return err
	}
	other := func(c chat) string {
		if c.Members[0] == m.ID {
			return c.Members[1]
		}
		return c.Members[0]
	}
	ids := make([]string, len(list))
	for i, c := range list {
		ids[i] = other(c)
	}
	people, err := s.membersByID(ctx, ids)
	if err != nil {
		return err
	}
	hidden, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	cursor, err := s.db.messages.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"to": m.ID, "read": false}},
		bson.M{"$group": bson.M{"_id": "$from", "n": bson.M{"$sum": 1}}},
	})
	if err != nil {
		return err
	}
	var unread []struct {
		From string `bson:"_id"`
		N    int    `bson:"n"`
	}
	if err := cursor.All(ctx, &unread); err != nil {
		return err
	}
	count := map[string]int{}
	for _, u := range unread {
		count[u.From] = u.N
	}
	out := []object{}
	for i, c := range list {
		if p := people[ids[i]]; p != nil && !p.Blocked && !slices.Contains(hidden, p.ID) {
			out = append(out, object{"person": p.card(), "text": cut(c.LastText, 140), "mine": c.LastFrom == m.ID, "at": iso(&c.LastAt),
				"unread": count[p.ID], "request": !c.Open && c.LastFrom != m.ID})
		}
	}
	return r.json(200, object{"chats": out})
}

// access is what m can do in a conversation now.
type access struct {
	closed string // why they cannot write, or ""
	photo  bool   // strangers get no photos
	call   bool   // both have written
}

func (s *Server) access(ctx context.Context, m, to *member) (access, error) {
	mine, theirs, err := s.blocks(ctx, m.ID, to.ID)
	if err != nil {
		return access{}, err
	}
	if mine {
		return access{closed: "You blocked " + to.Name + "."}, nil
	}
	if theirs {
		return access{closed: "You cannot write to this person."}, nil
	}
	var c chat
	err = s.db.chats.FindOne(ctx, bson.M{"_id": chatID(m.ID, to.ID)}).Decode(&c)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return access{}, err
	}
	if c.Open {
		return access{photo: true, call: true}, nil
	}
	n, err := s.db.follows.CountDocuments(ctx, bson.M{"_id": to.ID + ":" + m.ID})
	if err != nil {
		return access{}, err
	}
	if n > 0 || (c.ID != "" && c.LastFrom != m.ID) {
		return access{photo: true}, nil
	}
	if c.ID == "" {
		return access{}, nil
	}
	return access{closed: "You can write again when " + to.Name + " answers or follows you."}, nil
}

// readMessage reads the text, which can be empty when there is a photo, sticker, or GIF.
func readMessage(in input) (string, error) {
	media, err := readChatMedia(in)
	if err != nil {
		return "", err
	}
	text := trim(str(in["text"]))
	if text == "" && str(in["photo"]) == "" && media == nil {
		return "", failField(400, "Write something first.", "text")
	}
	if length(text) > maxMessage {
		return "", failField(400, fmt.Sprintf("That is too long. The limit is %d characters.", maxMessage), "text")
	}
	return text, nil
}

func (s *Server) conversation(r *request, m *member) error {
	ctx := r.Context()
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return fail(400, "You cannot write to yourself.")
	}
	filter := bson.M{"chat": chatID(m.ID, who.ID)}
	if v := r.URL.Query().Get("before"); v != "" {
		if !uuidShape.MatchString(v) {
			return fail(400, "That request could not be read.")
		}
		var first message
		err := s.db.messages.FindOne(ctx, bson.M{"_id": v, "chat": filter["chat"]}).Decode(&first)
		if errors.Is(err, mongo.ErrNoDocuments) {
			return fail(404, "That message is not here any more.")
		}
		if err != nil {
			return err
		}
		filter["$or"] = bson.A{bson.M{"createdAt": bson.M{"$lt": first.CreatedAt}}, bson.M{"createdAt": first.CreatedAt, "_id": bson.M{"$lt": v}}}
	}
	list, err := find[message](ctx, s.db.messages, filter,
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(messagesPage+1))
	if err != nil {
		return err
	}
	more := len(list) > messagesPage
	if more {
		list = list[:messagesPage]
	}
	slices.Reverse(list)
	out, unread := []object{}, []string{}
	for i := range list {
		out = append(out, messageJSON(&list[i], m.ID))
		if list[i].To == m.ID && !list[i].Read {
			unread = append(unread, list[i].ID)
		}
	}
	if len(unread) > 0 {
		if _, err := s.db.messages.UpdateMany(ctx, bson.M{"to": m.ID, "from": who.ID, "read": false}, bson.M{"$set": bson.M{"read": true}}); err != nil {
			return err
		}
	}
	s.typing.clear(dmTypingKey(m.ID, who.ID), m.ID)
	a, err := s.access(ctx, m, who)
	if err != nil {
		return err
	}
	blocked, _, err := s.blocks(ctx, m.ID, who.ID)
	if err != nil {
		return err
	}
	return r.json(200, object{"person": who.card(), "messages": out, "more": more, "closed": a.closed, "photos": a.photo, "calls": a.call, "blocked": blocked})
}

func messageJSON(v *message, viewer string) object {
	out := object{"id": v.ID, "text": v.Text, "photo": v.Photo, "call": v.Call, "mine": v.From == viewer, "at": iso(&v.CreatedAt)}
	if v.Media != nil {
		out["media"] = v.Media
	}
	return out
}

func (s *Server) sendMessage(r *request, m *member) error {
	ctx := r.Context()
	text, err := readMessage(r.body)
	if err != nil {
		return err
	}
	media, err := readChatMedia(r.body)
	if err != nil {
		return err
	}
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	if who.ID == m.ID {
		return fail(400, "You cannot write to yourself.")
	}
	if _, err := s.rateLimit(ctx, "message:"+m.ID, 40, 5, "You are writing very fast. Take a short break and try again."); err != nil {
		return err
	}
	id := chatID(m.ID, who.ID)
	photo := ""
	if data := str(r.body["photo"]); data != "" {
		s.typing.clear(dmTypingKey(m.ID, who.ID), m.ID)
	a, err := s.access(ctx, m, who)
		if err != nil || a.closed != "" {
			return refusal(err, a.closed)
		}
		if !a.photo {
			return failField(403, "You can send photos when "+who.Name+" answers or follows you.", "photo")
		}
		if photo, err = s.savePhoto(ctx, data, id, m); err != nil {
			return err
		}
	}
	known, err := s.db.chats.CountDocuments(ctx, bson.M{"_id": id})
	if err != nil {
		return err
	}
	if known == 0 {
		// Blocked people should not use up the limit of new conversations
		if a, err := s.access(ctx, m, who); err != nil || a.closed != "" {
			return refusal(err, a.closed)
		}
		if _, err := s.rateLimit(ctx, "new-chat:"+m.ID, 20, 24*60, "You wrote to a lot of new people today. Please try again tomorrow."); err != nil {
			return err
		}
	}
	var v message
	err = s.db.transaction(ctx, func(ctx context.Context) error {
		// Both members' conversations wait here, so two messages at once cannot both be the first
		if _, err := s.db.chats.UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"lock": 1}}); err != nil {
			return err
		}
		if a, err := s.access(ctx, m, who); err != nil || a.closed != "" {
			return refusal(err, a.closed)
		}
		v = message{ID: newID(), Chat: id, From: m.ID, To: who.ID, Text: text, Photo: photo, Media: media, CreatedAt: time.Now().Truncate(time.Millisecond)}
		fallback := "Photo"
		if media != nil {
			fallback = media.label()
		}
		short := or(text, fallback)
		var before chat
		err := s.db.chats.FindOne(ctx, bson.M{"_id": id}).Decode(&before)
		if errors.Is(err, mongo.ErrNoDocuments) {
			_, err = s.db.chats.InsertOne(ctx, chat{id, []string{m.ID, who.ID}, false, short, m.ID, v.CreatedAt})
		} else if err == nil {
			_, err = s.db.chats.UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": bson.M{
				"open": before.Open || before.LastFrom != m.ID, "lastText": short, "lastFrom": m.ID, "lastAt": v.CreatedAt}})
		}
		if err != nil {
			return err
		}
		_, err = s.db.messages.InsertOne(ctx, v)
		return err
	})
	if err != nil {
		if dropped := s.dropPhotos(ctx, []string{photo}); dropped != nil {
			return dropped
		}
	}
	if mongo.IsDuplicateKeyError(err) {
		return fail(409, "Please send that again.")
	}
	if err != nil {
		return err
	}
	s.typing.clear(dmTypingKey(m.ID, who.ID), m.ID)
	a, err := s.access(ctx, m, who)
	if err != nil {
		return err
	}
	return r.json(201, object{"message": messageJSON(&v, m.ID), "closed": a.closed, "photos": a.photo, "calls": a.call})
}

func refusal(err error, why string) error {
	if err != nil {
		return err
	}
	return fail(403, why)
}

func (s *Server) reportChat(r *request, m *member) error {
	ctx := r.Context()
	if _, err := s.rateLimit(ctx, "report:"+m.ID, 20, 60, "You have sent a lot of reports. Please try again later."); err != nil {
		return err
	}
	who, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	list, err := find[message](ctx, s.db.messages, bson.M{"chat": chatID(m.ID, who.ID)},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: -1}}).SetLimit(reportedLast))
	if err != nil {
		return err
	}
	if !slices.ContainsFunc(list, func(v message) bool { return v.From == who.ID && v.Call == "" }) {
		return fail(409, "This person has not written to you.")
	}
	slices.Reverse(list)
	rep := messageReport{ID: m.ID + ":" + who.ID, MemberID: m.ID, AboutID: who.ID, Reason: r.body.text("reason", 300), CreatedAt: time.Now()}
	for _, v := range list {
		rep.Lines = append(rep.Lines, line{v.From == who.ID, v.Text, v.Photo})
	}
	if _, err := s.db.messageReports.ReplaceOne(ctx, bson.M{"_id": rep.ID}, rep, options.Replace().SetUpsert(true)); err != nil {
		return err
	}
	return r.json(201, object{"ok": true})
}

/* ── For the team ── */

// reportedChats is only what members sent in. The team cannot read other messages.
func (s *Server) reportedChats(ctx context.Context) ([]object, error) {
	list, err := find[messageReport](ctx, s.db.messageReports, bson.M{}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(100))
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, rep := range list {
		ids = append(ids, rep.MemberID, rep.AboutID)
	}
	people, err := s.membersByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := []object{}
	for _, rep := range list {
		if by, about := people[rep.MemberID], people[rep.AboutID]; by != nil && about != nil {
			out = append(out, object{"id": rep.ID, "by": by.card(), "about": about.card(), "aboutId": about.ID, "blocked": about.Blocked,
				"reason": rep.Reason, "place": rep.Place, "lines": rep.Lines, "createdAt": iso(&rep.CreatedAt)})
		}
	}
	return out, nil
}

func (s *Server) dismissChatReport(r *request) error {
	var rep messageReport
	err := s.db.messageReports.FindOneAndDelete(r.Context(), bson.M{"_id": r.id}).Decode(&rep)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return err
	}
	photos := []string{}
	for _, l := range rep.Lines {
		photos = append(photos, l.Photo)
	}
	if err := s.dropPhotos(r.Context(), photos); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}
