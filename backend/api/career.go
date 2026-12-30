package api

import (
	"context"
	"slices"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

// What members do: their study or work, and the badges they buy for it with coins.
// They say this about themselves. Nobody checks it, so a badge is decoration and not proof.

var roles = []string{"student", "professional", "community"}

const (
	maxEntries    = 10
	maxCoverBytes = 400 * 1024
)

// entry is one job or one course on a profile. A year of 0 was not given.
type entry struct {
	Title string `bson:"title" json:"title"`
	Org   string `bson:"org" json:"org"`
	From  int    `bson:"from" json:"from"`
	To    int    `bson:"to" json:"to"`
	Text  string `bson:"text" json:"text"`
}

// badge is a copy from the shop, so it stays when the shop changes.
type badge struct {
	ID   string `bson:"id" json:"id"`
	Name string `bson:"name" json:"name"`
	Icon string `bson:"icon" json:"icon"`
	For  string `bson:"for" json:"for"`
}

// filled turns a missing list into an empty one, for members from before there were these lists.
func filled[T any](list []T) []T {
	if list == nil {
		return []T{}
	}
	return list
}

func (m *member) wornBadge() *badge {
	for i := range m.Badges {
		if m.Badges[i].ID == m.Badge {
			return &m.Badges[i]
		}
	}
	return nil
}

func readYear(v any, message, field string) (int, error) {
	if v == nil || str(v) == "" || str(v) == "0" {
		return 0, nil
	}
	return wholeNumber(v, 1950, time.Now().Year()+10, message, field)
}

// readCareer is the part of the sign-up form about study or work. It fills the first line of the profile.
func (m *member) readCareer(in input) error {
	m.Role = str(in["role"])
	e := entry{Title: in.text("title", 80), Org: in.text("org", 80)}
	ask := map[string][2]string{
		"student":      {"Which school or college are you at?", "What do you study?"},
		"professional": {"Where do you work?", "What is your job title?"},
		"community":    {"What is your community called?", "What do you do there?"},
	}
	words, ok := ask[m.Role]
	if !ok {
		return failField(400, "Choose what describes you best.", "role")
	}
	if length(e.Org) < 2 {
		return failField(400, words[0], "org")
	}
	if length(e.Title) < 2 {
		return failField(400, words[1], "title")
	}
	m.Headline = e.Title + " at " + e.Org
	if m.Role != "student" {
		m.Experience = []entry{e}
		return nil
	}
	const when = "Which year do you finish? For example 2028."
	var err error
	if e.To, err = readYear(in["year"], when, "year"); err != nil {
		return err
	}
	if e.To == 0 {
		return failField(400, when, "year")
	}
	m.Education = []entry{e}
	return nil
}

// readEntries reads the jobs or courses from the profile form. Empty lines are left out.
func readEntries(in input, key string) ([]entry, error) {
	list, _ := in[key].([]any)
	out := []entry{}
	for _, v := range list {
		fields, _ := v.(map[string]any)
		line := input(fields)
		e := entry{Title: line.text("title", 80), Org: line.text("org", 80), Text: line.text("text", 500)}
		if e.Title == "" && e.Org == "" && e.Text == "" {
			continue
		}
		if len(out) == maxEntries {
			return nil, failField(400, "You can add up to 10 lines here.", key)
		}
		if e.Title == "" || e.Org == "" {
			if key == "education" {
				return nil, failField(400, "Add the course and the school for each line under education.", key)
			}
			return nil, failField(400, "Add the title and the company for each line under experience.", key)
		}
		var err error
		if e.From, err = readYear(line["from"], "Write years like 2024.", key); err != nil {
			return nil, err
		}
		if e.To, err = readYear(line["to"], "Write years like 2024.", key); err != nil {
			return nil, err
		}
		if e.To != 0 && e.From > e.To {
			return nil, failField(400, "The start year of "+e.Org+" is after its end year.", key)
		}
		out = append(out, e)
	}
	return out, nil
}

/* ── Badges ── */

var badgeIcons = []string{"cap", "moon", "rocket", "case", "coffee", "server", "users", "mic", "pin", "star", "code", "heart"}

// firstBadges go into the shop once. The team can change, hide or delete them there.
var firstBadges = []product{
	{Name: "Campus Coder", For: "student", Icon: "cap", Price: 50, Details: "For everyone who builds between lectures."},
	{Name: "Hostel Hacker", For: "student", Icon: "moon", Price: 100, Details: "Best commits happen after midnight."},
	{Name: "Final Year Builder", For: "student", Icon: "rocket", Price: 200, Details: "The final project is a real product."},
	{Name: "On the Job", For: "professional", Icon: "case", Price: 50, Details: "Builds for a living."},
	{Name: "After Hours", For: "professional", Icon: "coffee", Price: 100, Details: "Work is done, the side project is not."},
	{Name: "Ships to Production", For: "professional", Icon: "server", Price: 200, Details: "Even on a Friday."},
	{Name: "Community Builder", For: "community", Icon: "users", Price: 50, Details: "Brings people together."},
	{Name: "Meetup Host", For: "community", Icon: "mic", Price: 100, Details: "Knows how to test a microphone."},
	{Name: "City Connector", For: "community", Icon: "pin", Price: 200, Details: "Knows every builder in town."},
}

func (d *store) addFirstBadges(ctx context.Context) error {
	for i, p := range firstBadges {
		// The same ids every time, so two servers starting at once add them once
		p.ID = "0badbade-0000-4000-8000-00000000000" + string(rune('1'+i))
		p.Kind, p.Active, p.Sizes, p.CreatedAt = "badge", true, []string{}, time.Now()
		if _, err := d.products.InsertOne(ctx, p); err != nil && !mongo.IsDuplicateKeyError(err) {
			return err
		}
	}
	return nil
}

// groupsOf lists whose badges a member can get. Running an approved community counts as well as saying so.
func (s *Server) groupsOf(ctx context.Context, m *member) ([]string, error) {
	groups := []string{}
	if m.Role != "" {
		groups = append(groups, m.Role)
	}
	if m.Role != "community" {
		n, err := s.db.communities.CountDocuments(ctx, bson.M{"ownerId": m.ID, "status": "approved"})
		if err != nil {
			return nil, err
		}
		if n > 0 {
			groups = append(groups, "community")
		}
	}
	return groups, nil
}

// buyBadge takes the coins and puts the badge on the profile, next to the name. Nothing is delivered.
func (s *Server) buyBadge(r *request, m *member) error {
	groups, err := s.groupsOf(r.Context(), m)
	if err != nil {
		return err
	}
	var b badge
	err = s.db.transaction(r.Context(), func(ctx context.Context) error {
		who, err := s.db.lockMember(ctx, m.ID)
		if err != nil {
			return err
		}
		list, err := s.products(ctx, bson.M{"_id": r.id, "active": true, "kind": "badge"})
		if err != nil {
			return err
		}
		if len(list) == 0 {
			return fail(404, noProduct)
		}
		p := list[0]
		if slices.ContainsFunc(who.Badges, func(b badge) bool { return b.ID == p.ID }) {
			return fail(409, "You already have this badge.")
		}
		if p.For != "" && !slices.Contains(groups, p.For) {
			return fail(403, "This badge is for another group. You can change what you do in your profile.")
		}
		if shown, ok := number(r.body["price"]); ok && int(shown) != p.Price {
			return fail(409, "The price has changed. Load the page again.")
		}
		if who.Coins < p.Price {
			return fail(409, "You do not have enough coins for this yet.")
		}
		b = badge{p.ID, p.Name, p.Icon, p.For}
		if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"badges": append(filled(who.Badges), b), "badge": b.ID}}); err != nil {
			return err
		}
		return s.db.moveCoins(ctx, coinEntry{ID: "badge:" + m.ID + ":" + p.ID, MemberID: m.ID, Amount: -p.Price, Reason: "Badge: " + p.Name}, 0)
	})
	if err != nil {
		return err
	}
	return r.json(201, object{"badge": b})
}

// wearBadge chooses the badge next to the name. No id means none.
func (s *Server) wearBadge(r *request, m *member) error {
	id := str(r.body["id"])
	if id != "" && !slices.ContainsFunc(m.Badges, func(b badge) bool { return b.ID == id }) {
		return fail(404, "You do not have that badge.")
	}
	if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"badge": id}}); err != nil {
		return err
	}
	m.Badge = id
	return r.json(200, object{"user": m.own()})
}
