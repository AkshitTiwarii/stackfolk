package api

import (
	"context"
	"errors"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Communities that members register here. The team approves each one. After that it has a page of its own,
// people can join it, and its owner can publish events, see who registered and check people in.

const (
	noCommunity    = "We could not find that community."
	maxCommunities = 3
	maxHostImage   = 350 * 1024
)

var communityStatuses = []string{"pending", "approved", "rejected", "suspended"}

type community struct {
	ID        string    `bson:"_id"`
	Slug      string    `bson:"slug"`
	Name      string    `bson:"name"`
	Tagline   string    `bson:"tagline"`
	About     string    `bson:"about"`
	City      string    `bson:"city"`
	Country   string    `bson:"country"`
	Logo      string    `bson:"logo"`
	Website   string    `bson:"website"`
	Discord   string    `bson:"discord"`
	Instagram string    `bson:"instagram"`
	LinkedIn  string    `bson:"linkedin"`
	OwnerID   string    `bson:"ownerId"`
	Status    string    `bson:"status"`
	Note      string    `bson:"note"` // from the team to the owner
	CreatedAt time.Time `bson:"createdAt"`

	Rooms    []room              `bson:"rooms,omitempty"` // its channels; none means the usual ones
	Roles    map[string]string   `bson:"roles,omitempty"`
	RoomLast map[string]lastPost `bson:"roomLast,omitempty"`
}

type joined struct {
	ID          string    `bson:"_id"` // community:member
	CommunityID string    `bson:"communityId"`
	MemberID    string    `bson:"memberId"`
	CreatedAt   time.Time `bson:"createdAt"`

	Seen map[string]time.Time `bson:"seen,omitempty"` // how far they read in each channel
}

type communityCard struct {
	Slug    string `json:"slug"`
	Name    string `json:"name"`
	Tagline string `json:"tagline"`
	City    string `json:"city"`
	Country string `json:"country"`
	Logo    string `json:"logo"`
	Status  string `json:"status"`
	Members int    `json:"members"`
}

type communityRef struct {
	Slug string `json:"slug"`
	Name string `json:"name"`
}

// cards adds the number of members to each community.
func (s *Server) communityCards(ctx context.Context, list []community) ([]communityCard, error) {
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	cursor, err := s.db.joined.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"communityId": bson.M{"$in": ids}}},
		bson.M{"$group": bson.M{"_id": "$communityId", "n": bson.M{"$sum": 1}}},
	})
	if err != nil {
		return nil, err
	}
	var groups []struct {
		ID string `bson:"_id"`
		N  int    `bson:"n"`
	}
	if err := cursor.All(ctx, &groups); err != nil {
		return nil, err
	}
	members := map[string]int{}
	for _, g := range groups {
		members[g.ID] = g.N
	}
	out := []communityCard{}
	for _, c := range list {
		out = append(out, communityCard{c.Slug, c.Name, c.Tagline, c.City, c.Country, c.Logo, c.Status, members[c.ID]})
	}
	return out, nil
}

func (s *Server) communityBySlug(ctx context.Context, slug string) (*community, error) {
	var c community
	err := s.db.communities.FindOne(ctx, bson.M{"slug": slug}).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, noCommunity)
	}
	return &c, err
}

func (s *Server) ownCommunity(ctx context.Context, slug string, m *member) (*community, error) {
	c, err := s.communityBySlug(ctx, slug)
	if err == nil && c.OwnerID != m.ID {
		return nil, fail(403, "Only the person who registered this community can do that.")
	}
	return c, err
}

var uploaded = regexp.MustCompile(`^/api/images/[a-f0-9-]{36}$`)

func readCommunity(in input) (*community, error) {
	c := &community{
		Name:    in.text("name", 100),
		Tagline: in.text("tagline", 140),
		About:   in.text("about", 3000),
		Logo:    in.text("logo", 100),
	}
	if n := length(c.Name); n < 3 || n > 60 {
		return nil, failField(400, "Give the community a name of 3 to 60 characters.", "name")
	}
	if c.Tagline == "" {
		return nil, failField(400, "Say in one line what the community is about.", "tagline")
	}
	var err error
	if c.City, c.Country, err = readPlace(in); err != nil {
		return nil, err
	}
	if c.Country == "" {
		return nil, failField(400, "Choose a country.", "country")
	}
	if c.Logo != "" && !uploaded.MatchString(c.Logo) {
		return nil, failField(400, "Upload the logo again.", "logo")
	}
	for key, to := range map[string]*string{"website": &c.Website, "discord": &c.Discord, "instagram": &c.Instagram, "linkedin": &c.LinkedIn} {
		if v := in.text(key, 300); v != "" {
			if *to, err = httpsURL(v, "Links have to start with https://", key); err != nil {
				return nil, err
			}
		}
	}
	return c, nil
}

func (s *Server) createCommunity(r *request, m *member) error {
	ctx := r.Context()
	c, err := readCommunity(r.body)
	if err != nil {
		return err
	}
	c.Slug = slugify(c.Name)
	if slices.Contains(reserved, c.Slug) {
		return failField(409, "The name “"+c.Name+"” is reserved for the Stackfolk team. Please choose another one.", "name")
	}
	if len(c.Slug) < 3 {
		return failField(409, "The name needs at least three letters or numbers, with letters from A to Z.", "name")
	}
	n, err := s.db.communities.CountDocuments(ctx, bson.M{"ownerId": m.ID})
	if err != nil {
		return err
	}
	if n >= maxCommunities {
		return fail(409, "You can register up to three communities.")
	}
	c.ID, c.OwnerID, c.Status, c.CreatedAt = newID(), m.ID, "pending", time.Now()
	if _, err := s.db.communities.InsertOne(ctx, c); err != nil {
		if mongo.IsDuplicateKeyError(err) {
			return failField(409, "There is already a community with this name.", "name")
		}
		return err
	}
	if err := s.join(ctx, c.ID, m.ID); err != nil {
		return err
	}
	return r.json(201, object{"slug": c.Slug})
}

func (s *Server) updateCommunity(r *request, m *member) error {
	ctx := r.Context()
	before, err := s.ownCommunity(ctx, r.id, m)
	if err != nil {
		return err
	}
	c, err := readCommunity(r.body)
	if err != nil {
		return err
	}
	set := bson.M{"name": c.Name, "tagline": c.Tagline, "about": c.About, "city": c.City, "country": c.Country, "logo": c.Logo,
		"website": c.Website, "discord": c.Discord, "instagram": c.Instagram, "linkedin": c.LinkedIn}
	// A new name is looked at again, so an approved page cannot turn into someone else's. A rejected one gets another chance.
	if before.Status == "rejected" || (before.Status == "approved" && c.Name != before.Name) {
		set["status"], set["note"] = "pending", ""
		if err := s.suspendEvents(ctx, before.ID, true); err != nil {
			return err
		}
	}
	if _, err := s.db.communities.UpdateOne(ctx, bson.M{"_id": before.ID}, bson.M{"$set": set}); err != nil {
		return err
	}
	if _, err := s.db.events.UpdateMany(ctx, bson.M{"communityId": before.ID}, bson.M{"$set": bson.M{"host": c.Name, "community.name": c.Name}}); err != nil {
		return err
	}
	if before.Logo != c.Logo {
		if err := s.deleteOwnImage(ctx, before.Logo, m); err != nil {
			return err
		}
	}
	return r.json(200, object{"slug": before.Slug})
}

func (s *Server) join(ctx context.Context, communityID, memberID string) error {
	_, err := s.db.joined.InsertOne(ctx, joined{ID: communityID + ":" + memberID, CommunityID: communityID, MemberID: memberID, CreatedAt: time.Now()})
	if mongo.IsDuplicateKeyError(err) {
		return nil
	}
	return err
}

func (s *Server) joinCommunity(r *request, m *member) error {
	ctx := r.Context()
	c, err := s.communityBySlug(ctx, r.id)
	if err != nil {
		return err
	}
	if c.Status != "approved" {
		return fail(404, noCommunity)
	}
	if r.Method == "DELETE" {
		if err := s.removeVoiceMember(ctx, m.ID, bson.M{"communityId": c.ID}); err != nil {
			return err
		}
		_, err = s.db.joined.DeleteOne(ctx, bson.M{"_id": c.ID + ":" + m.ID})
	} else {
		err = s.join(ctx, c.ID, m.ID)
	}
	if err != nil {
		return err
	}
	if r.Method == "DELETE" {
		if _, err := s.db.communities.UpdateOne(ctx, bson.M{"_id": c.ID, "roles." + m.ID: "moderator"}, bson.M{"$unset": bson.M{"roles." + m.ID: ""}}); err != nil {
			return err
		}
	}
	if err := s.roomChanged(ctx, c.ID, "hall"); err != nil {
		return err
	}
	n, err := s.db.joined.CountDocuments(ctx, bson.M{"communityId": c.ID})
	if err != nil {
		return err
	}
	return r.json(200, object{"joined": r.Method != "DELETE", "members": n})
}

func (s *Server) listCommunities(r *request) error {
	list, err := find[community](r.Context(), s.db.communities, bson.M{"status": "approved"},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(300))
	if err != nil {
		return err
	}
	cards, err := s.communityCards(r.Context(), list)
	if err != nil {
		return err
	}
	return r.json(200, object{"communities": cards})
}

// myCommunities lists what the member runs and what they joined.
func (s *Server) myCommunities(r *request, m *member) error {
	ctx := r.Context()
	mine, err := find[joined](ctx, s.db.joined, bson.M{"memberId": m.ID})
	if err != nil {
		return err
	}
	ids := make([]string, len(mine))
	for i := range mine {
		ids[i] = mine[i].CommunityID
	}
	list, err := find[community](ctx, s.db.communities, bson.M{"$or": bson.A{
		bson.M{"ownerId": m.ID}, bson.M{"_id": bson.M{"$in": ids}, "status": "approved"},
	}}, options.Find().SetSort(bson.M{"name": 1}))
	if err != nil {
		return err
	}
	var own, member []community
	for _, c := range list {
		if c.OwnerID == m.ID {
			own = append(own, c)
		} else {
			member = append(member, c)
		}
	}
	a, err := s.communityCards(ctx, own)
	if err != nil {
		return err
	}
	b, err := s.communityCards(ctx, member)
	if err != nil {
		return err
	}
	return r.json(200, object{"own": a, "joined": b})
}

// communityPage is the page of one community. Its owner sees it before it is approved, and hidden events.
func (s *Server) communityPage(r *request) error {
	ctx := r.Context()
	viewer, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	c, err := s.communityBySlug(ctx, r.id)
	if err != nil {
		return err
	}
	mine := viewer != nil && viewer.ID == c.OwnerID
	if c.Status != "approved" && !mine {
		return fail(404, noCommunity)
	}
	filter := bson.M{"communityId": c.ID}
	if !mine {
		filter["published"], filter["suspended"] = true, bson.M{"$ne": true}
	}
	events, err := s.db.findEvents(ctx, filter)
	if err != nil {
		return err
	}
	shown := make([]any, len(events))
	for i := range events {
		if mine {
			shown[i] = events[i].admin()
		} else {
			shown[i] = events[i].public()
		}
	}
	cards, err := s.communityCards(ctx, []community{*c})
	if err != nil {
		return err
	}
	isIn := int64(0)
	if viewer != nil {
		if isIn, err = s.db.joined.CountDocuments(ctx, bson.M{"_id": c.ID + ":" + viewer.ID}); err != nil {
			return err
		}
	}
	page := object{
		"slug": c.Slug, "name": c.Name, "tagline": c.Tagline, "about": c.About, "city": c.City, "country": c.Country, "logo": c.Logo,
		"website": c.Website, "discord": c.Discord, "instagram": c.Instagram, "linkedin": c.LinkedIn,
		"members": cards[0].Members, "joined": isIn > 0, "mine": mine, "rooms": c.rooms(),
	}
	if mine {
		page["status"], page["note"] = c.Status, c.Note
	}
	owners, err := s.membersByID(ctx, []string{c.OwnerID})
	if err != nil {
		return err
	}
	if o := owners[c.OwnerID]; o != nil {
		page["owner"] = o.card()
	}
	return r.json(200, object{"community": page, "events": shown})
}

/* ── Events by a community ── */

// readHostEvent takes the same fields as the dashboard, without those that only the team may set.
func readHostEvent(in input, c *community) (*event, error) {
	for _, key := range []string{"featured", "page", "slug", "stat", "coins"} {
		delete(in, key)
	}
	in["host"] = c.Name
	if v := str(in["image"]); v != "" && !uploaded.MatchString(v) {
		return nil, failField(400, "Upload the picture again.", "image")
	}
	e, err := readEvent(in)
	if err != nil {
		return nil, err
	}
	if !e.Online && e.Country == "" {
		return nil, failField(400, "Choose the country and city, or mark the event as online.", "country")
	}
	e.CommunityID, e.Community = c.ID, &communityRef{c.Slug, c.Name}
	e.Suspended = c.Status != "approved"
	e.Coins = 0 // only the team gives coins, or people could make their own
	return e, nil
}

func (s *Server) createHostEvent(r *request, m *member) error {
	ctx := r.Context()
	c, err := s.ownCommunity(ctx, r.id, m)
	if err != nil {
		return err
	}
	if c.Status != "approved" {
		return fail(409, "You can add events once the Stackfolk team has approved your community.")
	}
	e, err := readHostEvent(r.body, c)
	if err != nil {
		return err
	}
	if _, err := s.rateLimit(ctx, "host:"+m.ID, 20, 24*60, "You have added a lot of events today. Please try again tomorrow."); err != nil {
		return err
	}
	e.ID, e.CreatedAt = newID(), time.Now()
	e.UpdatedAt = e.CreatedAt
	_, err = s.db.events.InsertOne(ctx, e)
	if mongo.IsDuplicateKeyError(err) {
		e.Slug = cut(e.Slug, 70) + "-" + e.ID[:6]
		_, err = s.db.events.InsertOne(ctx, e)
	}
	if err != nil {
		return err
	}
	return r.json(201, object{"event": e.admin()})
}

// hostEvent finds an event of a community that this member runs.
func (s *Server) hostEvent(ctx context.Context, id string, m *member) (*event, *community, error) {
	e, err := s.db.findEvent(ctx, goneEvent, bson.M{"_id": id})
	if err != nil {
		return nil, nil, err
	}
	var c community
	err = s.db.communities.FindOne(ctx, bson.M{"_id": e.CommunityID, "ownerId": m.ID}).Decode(&c)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil, fail(404, goneEvent)
	}
	return e, &c, err
}

func (s *Server) readHosted(r *request, m *member) error {
	e, _, err := s.hostEvent(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	return r.json(200, object{"event": e.admin()})
}

func (s *Server) updateHosted(r *request, m *member) error {
	ctx := r.Context()
	before, c, err := s.hostEvent(ctx, r.id, m)
	if err != nil {
		return err
	}
	e, err := readHostEvent(r.body, c)
	if err != nil {
		return err
	}
	e.Coins = before.Coins
	e.ID, e.Slug, e.CreatedAt, e.UpdatedAt, e.counts = before.ID, before.Slug, before.CreatedAt, time.Now(), before.counts
	if _, err := s.db.events.UpdateOne(ctx, bson.M{"_id": e.ID}, bson.M{"$set": e}); err != nil {
		return err
	}
	if before.Image != e.Image {
		if err := s.deleteOwnImage(ctx, before.Image, m); err != nil {
			return err
		}
	}
	return r.json(200, object{"event": e.admin()})
}

func (s *Server) deleteHosted(r *request, m *member) error {
	e, _, err := s.hostEvent(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	if err := s.deleteEvent(r.Context(), e.ID); err != nil {
		return err
	}
	if err := s.deleteOwnImage(r.Context(), e.Image, m); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

// hostQuery keeps the search and status, and fixes the event.
func hostQuery(r *request, eventID string) url.Values {
	q := r.URL.Query()
	q.Set("event", eventID)
	return q
}

func (s *Server) hostRegistrations(r *request, m *member) error {
	e, _, err := s.hostEvent(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	page, err := s.listRegistrations(r.Context(), hostQuery(r, e.ID))
	if err != nil {
		return err
	}
	return r.json(200, page)
}

func (s *Server) hostRegistrationsCSV(r *request, m *member) error {
	e, _, err := s.hostEvent(r.Context(), r.id, m)
	if err != nil {
		return err
	}
	body, err := s.registrationsCSV(r.Context(), hostQuery(r, e.ID))
	if err != nil {
		return err
	}
	return r.csv("registrations", body)
}

func (s *Server) updateHostRegistration(r *request, m *member) error {
	ctx := r.Context()
	var reg registration
	err := s.db.registrations.FindOne(ctx, bson.M{"_id": r.id}).Decode(&reg)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return fail(404, noRegistration)
	}
	if err != nil {
		return err
	}
	if _, _, err := s.hostEvent(ctx, reg.EventID, m); err != nil {
		return fail(404, noRegistration)
	}
	saved, err := s.updateRegistration(ctx, r.id, r.body)
	if err != nil {
		return err
	}
	return r.json(200, object{"registration": saved})
}

func (s *Server) hostImage(r *request, m *member) error {
	if len(str(r.body["data"])) > maxHostImage*4/3+4 {
		return failField(413, "That picture is too large.", "image")
	}
	if _, err := s.rateLimit(r.Context(), "host-image:"+m.ID, 30, 24*60, "You have uploaded a lot of pictures today. Please try again tomorrow."); err != nil {
		return err
	}
	address, err := s.saveImage(r.Context(), r.body)
	if err != nil {
		return err
	}
	id := strings.TrimPrefix(address, "/api/images/")
	if _, err := s.db.images.UpdateOne(r.Context(), bson.M{"_id": id}, bson.M{"$set": bson.M{"ownerId": m.ID}}); err != nil {
		return err
	}
	return r.json(201, object{"url": address})
}

// deleteOwnImage leaves pictures alone that someone else uploaded, because anyone can copy an address.
func (s *Server) deleteOwnImage(ctx context.Context, address string, m *member) error {
	_, err := s.db.images.DeleteOne(ctx, bson.M{"_id": strings.TrimPrefix(address, "/api/images/"), "ownerId": m.ID})
	return err
}

/* ── Finding events ── */

// discover lists every public event, by Stackfolk and by communities, for the map of cities and countries.
func (s *Server) discover(r *request) error {
	ctx := r.Context()
	list, err := s.db.findEvents(ctx, bson.M{"published": true, "suspended": bson.M{"$ne": true}})
	if err != nil {
		return err
	}
	out := []publicEvent{}
	for i := range list[:min(len(list), 500)] {
		p := list[i].public()
		p.Description = cut(p.Description, 160)
		out = append(out, p)
	}
	r.w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=15")
	return r.json(200, object{"events": out})
}

/* ── For the team ── */

func (s *Server) adminCommunities(r *request) error {
	ctx := r.Context()
	list, err := find[community](ctx, s.db.communities, bson.M{}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(300))
	if err != nil {
		return err
	}
	cards, err := s.communityCards(ctx, list)
	if err != nil {
		return err
	}
	ownerIDs := make([]string, len(list))
	for i := range list {
		ownerIDs[i] = list[i].OwnerID
	}
	owners, err := s.membersByID(ctx, ownerIDs)
	if err != nil {
		return err
	}
	out := []object{}
	for i, c := range list {
		o := object{"id": c.ID, "card": cards[i], "about": c.About, "note": c.Note, "createdAt": iso(&c.CreatedAt),
			"links": slices.DeleteFunc([]string{c.Website, c.Discord, c.Instagram, c.LinkedIn}, func(v string) bool { return v == "" })}
		if m := owners[c.OwnerID]; m != nil {
			o["owner"], o["email"] = m.card(), m.Email
		}
		out = append(out, o)
	}
	return r.json(200, object{"communities": out})
}

func (s *Server) suspendEvents(ctx context.Context, communityID string, suspended bool) error {
	_, err := s.db.events.UpdateMany(ctx, bson.M{"communityId": communityID}, bson.M{"$set": bson.M{"suspended": suspended}})
	return err
}

func (s *Server) decideCommunity(r *request) error {
	status := str(r.body["status"])
	if !slices.Contains(communityStatuses, status) || status == "pending" {
		return fail(400, "That status is not valid.")
	}
	done, err := s.db.communities.UpdateOne(r.Context(), bson.M{"_id": r.id},
		bson.M{"$set": bson.M{"status": status, "note": r.body.text("note", 300)}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(404, noCommunity)
	}
	if err := s.suspendEvents(r.Context(), r.id, status != "approved"); err != nil {
		return err
	}
	return r.json(200, object{"status": status})
}

// memberEvents is every event one member registered for, and whether they came.
func (s *Server) memberEvents(r *request) error {
	list, err := s.registrationsOf(r.Context(), r.id)
	if err != nil {
		return err
	}
	return r.json(200, object{"registrations": list})
}

// closeCommunities is for someone who deletes their account.
func (s *Server) closeCommunities(ctx context.Context, m *member) error {
	list, err := find[community](ctx, s.db.communities, bson.M{"ownerId": m.ID})
	if err != nil {
		return err
	}
	for _, c := range list {
		n, err := s.db.events.CountDocuments(ctx, bson.M{"communityId": c.ID})
		if err != nil {
			return err
		}
		if n > 0 {
			return fail(409, "Your community "+strings.TrimSpace(c.Name)+" has events. Delete them first, or write to us to hand the community over.")
		}
	}
	for _, c := range list {
		if err := s.deleteOwnImage(ctx, c.Logo, m); err != nil {
			return err
		}
		if _, err := s.db.voiceRooms.DeleteMany(ctx, bson.M{"communityId": c.ID}); err != nil {
			return err
		}
		if err := s.clearRooms(ctx, bson.M{"communityId": c.ID}); err != nil {
			return err
		}
		if _, err := s.db.joined.DeleteMany(ctx, bson.M{"communityId": c.ID}); err != nil {
			return err
		}
		if _, err := s.db.communities.DeleteOne(ctx, bson.M{"_id": c.ID}); err != nil {
			return err
		}
	}
	return nil
}
