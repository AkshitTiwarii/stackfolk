package api

import (
	"cmp"
	"context"
	"math"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"golang.org/x/text/unicode/norm"
)

var covers = []string{"web3", "sec", "ai", "iot", "open"}

// event is one document in the events collection.
type event struct {
	ID            string     `bson:"_id"`
	Slug          string     `bson:"slug"`
	Title         string     `bson:"title"`
	Kind          string     `bson:"kind"`
	Host          string     `bson:"host"`
	Tagline       string     `bson:"tagline"`
	Description   string     `bson:"description"`
	StartsAt      *time.Time `bson:"startsAt"`
	EndsAt        *time.Time `bson:"endsAt"`
	DateTba       bool       `bson:"dateTba"`
	Place         string     `bson:"place"`
	City          string     `bson:"city"`
	Country       string     `bson:"country"` // two letters, see cities.json
	Online        bool       `bson:"online"`
	Timezone      string     `bson:"timezone"`
	Stat          string     `bson:"stat"`
	Image         string     `bson:"image"`
	ImagePos      string     `bson:"imagePos"`
	ImageAlt      string     `bson:"imageAlt"`
	Cover         string     `bson:"cover"`
	Page          string     `bson:"page"`
	Registration  string     `bson:"registration"`
	RegisterURL   string     `bson:"registerUrl"`
	Capacity      *int       `bson:"capacity"`
	NeedsApproval bool       `bson:"needsApproval"`
	Featured      bool       `bson:"featured"`
	Published     bool       `bson:"published"`
	Coins         int        `bson:"coins"`       // for everyone who attends, set by the team
	OnlineRound   bool       `bson:"onlineRound"` // only selected people come to the venue
	ScannerUntil  *time.Time `bson:"scannerUntil,omitempty"`
	CreatedAt     time.Time  `bson:"createdAt"`
	UpdatedAt     time.Time  `bson:"updatedAt"`

	// Only for events by a registered community
	CommunityID string        `bson:"communityId,omitempty"`
	Community   *communityRef `bson:"community,omitempty"`
	Suspended   bool          `bson:"suspended"` // the community is not approved (any more)

	counts `bson:"-"`
}

// counts is worked out from the registrations, never stored.
type counts struct{ Taken, Pending, Total, CheckedIn int }

func (e *event) ended() bool {
	return !e.DateTba && (e.EndsAt == nil || e.EndsAt.Before(time.Now()))
}

func (e *event) full() bool { return e.Capacity != nil && e.Taken >= *e.Capacity }

func (e *event) visible() bool { return e.Published && !e.Suspended }

func (e *event) open() bool { return e.Registration == "form" && !e.ended() && !e.full() }

// eventJSON holds what the public site and the dashboard both get.
type eventJSON struct {
	ID            string  `json:"id"`
	Slug          string  `json:"slug"`
	Title         string  `json:"title"`
	Kind          string  `json:"kind"`
	Host          string  `json:"host"`
	Tagline       string  `json:"tagline"`
	Description   string  `json:"description"`
	StartsAt      *string `json:"startsAt"`
	EndsAt        *string `json:"endsAt"`
	DateTba       bool    `json:"dateTba"`
	Date          string  `json:"date"`
	Place         string  `json:"place"`
	City          string  `json:"city"`
	Country       string  `json:"country"`
	Online        bool    `json:"online"`
	Timezone      string  `json:"timezone"`
	Stat          string  `json:"stat"`
	Image         string  `json:"image"`
	ImagePos      string  `json:"imagePos"`
	Alt           string  `json:"alt"`
	Cover         string  `json:"cover"`
	Page          string  `json:"page"`
	Registration  string  `json:"registration"`
	RegisterURL   string  `json:"registerUrl"`
	Featured      bool    `json:"featured"`
	Capacity      *int    `json:"capacity"`
	NeedsApproval bool    `json:"needsApproval"`
	Coins         int     `json:"coins"`
	OnlineRound   bool    `json:"onlineRound"`

	Community *communityRef `json:"community"`
}

type publicEvent struct {
	eventJSON
	RegistrationOpen bool `json:"registrationOpen"`
	SeatsLeft        *int `json:"seatsLeft"`
}

type adminEvent struct {
	eventJSON
	Published bool `json:"published"`
	Suspended bool `json:"suspended"`
	Taken     int  `json:"taken"`
	Pending   int  `json:"pending"`
	Total     int  `json:"total"`
	CheckedIn int  `json:"checkedIn"`
}

func (e *event) shape() eventJSON {
	date := "Date to be announced"
	if !e.DateTba {
		date = formatEventDate(e.StartsAt, e.EndsAt, zone(e.Timezone))
	}
	return eventJSON{
		ID: e.ID, Slug: e.Slug, Title: e.Title, Kind: e.Kind, Host: e.Host, Tagline: e.Tagline, Description: e.Description,
		StartsAt: iso(e.StartsAt), EndsAt: iso(e.EndsAt), DateTba: e.DateTba, Date: date, Place: e.Place, Stat: e.Stat,
		City: e.City, Country: e.Country, Online: e.Online, Timezone: or(e.Timezone, homeZone), Community: e.Community,
		Image: e.Image, ImagePos: e.ImagePos, Alt: e.ImageAlt, Cover: e.Cover, Page: e.Page, Registration: e.Registration,
		RegisterURL: e.RegisterURL, Featured: e.Featured, Capacity: e.Capacity, NeedsApproval: e.NeedsApproval,
		Coins: e.Coins, OnlineRound: e.OnlineRound,
	}
}

func (e *event) public() publicEvent {
	p := publicEvent{eventJSON: e.shape(), RegistrationOpen: e.open()}
	p.ID = e.Slug
	if p.Alt == "" {
		p.Alt = e.Title
	}
	if e.Registration != "link" {
		p.RegisterURL = ""
	}
	if e.Capacity != nil {
		left := max(0, *e.Capacity-e.Taken)
		p.SeatsLeft = &left
	}
	return p
}

func (e *event) admin() adminEvent {
	return adminEvent{e.shape(), e.Published, e.Suspended, e.Taken, e.Pending, e.Total, e.CheckedIn}
}

func countIf(condition any) bson.M {
	return bson.M{"$sum": bson.M{"$cond": bson.A{condition, 1, 0}}}
}

// addCounts fills in the numbers of each event.
func (d *store) addCounts(ctx context.Context, events []event) error {
	ids := make([]string, len(events))
	for i := range events {
		ids[i] = events[i].ID
	}
	cursor, err := d.registrations.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"eventId": bson.M{"$in": ids}}},
		bson.M{"$group": bson.M{
			"_id":   "$eventId",
			"total": bson.M{"$sum": 1},
			// Seats are held by everyone who is confirmed or waiting for approval.
			"taken":     countIf(bson.M{"$in": bson.A{"$status", holdsSeat}}),
			"pending":   countIf(bson.M{"$eq": bson.A{"$status", "pending"}}),
			"checkedIn": countIf(bson.M{"$gt": bson.A{"$checkedInAt", nil}}),
		}},
	})
	if err != nil {
		return err
	}
	var groups []struct {
		ID        string `bson:"_id"`
		Taken     int    `bson:"taken"`
		Pending   int    `bson:"pending"`
		Total     int    `bson:"total"`
		CheckedIn int    `bson:"checkedIn"`
	}
	if err := cursor.All(ctx, &groups); err != nil {
		return err
	}
	for _, g := range groups {
		i := slices.Index(ids, g.ID)
		events[i].counts = counts{g.Taken, g.Pending, g.Total, g.CheckedIn}
	}
	return nil
}

// byTime compares two times; a missing time goes last either way.
func byTime(a, b *time.Time, latestFirst bool) int {
	switch {
	case a == nil && b == nil:
		return 0
	case a == nil:
		return 1
	case b == nil:
		return -1
	case latestFirst:
		return b.Compare(*a)
	}
	return a.Compare(*b)
}

// sortEvents puts running and coming events first, soonest at the top, then past ones, latest at the top.
func sortEvents(events []event) {
	slices.SortFunc(events, func(a, b event) int {
		if a.ended() != b.ended() {
			if a.ended() {
				return 1
			}
			return -1
		}
		return cmp.Or(
			byTime(a.StartsAt, b.StartsAt, a.ended()),
			b.CreatedAt.Compare(a.CreatedAt),
			cmp.Compare(a.Slug, b.Slug),
		)
	})
}

func (d *store) findEvents(ctx context.Context, filter bson.M) ([]event, error) {
	list, err := find[event](ctx, d.events, filter)
	if err != nil {
		return nil, err
	}
	sortEvents(list)
	return list, d.addCounts(ctx, list)
}

func (d *store) findEvent(ctx context.Context, missing string, filter bson.M) (*event, error) {
	list, err := d.findEvents(ctx, filter)
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, fail(404, missing)
	}
	return &list[0], nil
}

const (
	noEvent   = "We could not find that event."
	goneEvent = "That event no longer exists."
)

// listPublicEvents has only events by Stackfolk and its partners. discover also has those of communities.
func (s *Server) listPublicEvents(ctx context.Context) ([]publicEvent, error) {
	list, err := s.db.findEvents(ctx, bson.M{"published": true, "communityId": nil})
	out := make([]publicEvent, len(list))
	for i := range list {
		out[i] = list[i].public()
	}
	return out, err
}

func (s *Server) getPublicEvent(ctx context.Context, slug string) (publicEvent, error) {
	e, err := s.db.findEvent(ctx, noEvent, bson.M{"published": true, "suspended": bson.M{"$ne": true}, "slug": slug})
	if err != nil {
		return publicEvent{}, err
	}
	return e.public(), nil
}

func (s *Server) listAdminEvents(ctx context.Context) ([]adminEvent, error) {
	list, err := s.db.findEvents(ctx, bson.M{})
	out := make([]adminEvent, len(list))
	for i := range list {
		out[i] = list[i].admin()
	}
	return out, err
}

func httpsURL(value, message, field string) (string, error) {
	u, err := url.Parse(value)
	if err != nil || u.Scheme != "https" || u.Hostname() == "" || strings.ContainsAny(u.Host, " <>\"") {
		return "", failField(400, message, field)
	}
	u.Host = strings.ToLower(u.Host)
	if u.Path == "" {
		u.Path = "/"
	}
	return u.String(), nil
}

var (
	notSlug   = regexp.MustCompile(`[^a-z0-9]+`)
	imagePos  = regexp.MustCompile(`^\d{1,3}% \d{1,3}%$`)
	localPath = regexp.MustCompile(`^/([^/]|$)`)
	sitePage  = regexp.MustCompile(`^/([\w\-][\w\-/]*)?$`)
)

func slugify(value string) string {
	s := norm.NFKD.String(strings.ToLower(cut(trim(value), 80)))
	return strings.Trim(notSlug.ReplaceAllString(s, "-"), "-")
}

func oneOf(value string, allowed []string, otherwise string) string {
	if slices.Contains(allowed, value) {
		return value
	}
	return otherwise
}

func or(value, otherwise string) string {
	if value == "" {
		return otherwise
	}
	return value
}

// readEvent checks what the dashboard sent and turns it into column values.
func readEvent(in input) (*event, error) {
	slug := in["slug"]
	if !in.truthy("slug") {
		slug = in["title"]
	}
	e := &event{
		Title:         in.text("title", 100),
		Slug:          slugify(str(slug)),
		Kind:          or(in.text("kind", 40), "Hackathon"),
		Host:          or(in.text("host", 80), "Stackfolk"),
		Tagline:       in.text("tagline", 240),
		Description:   in.text("description", 6000),
		DateTba:       in.truthy("dateTba"),
		Place:         in.text("place", 120),
		Stat:          in.text("stat", 60),
		Image:         in.text("image", 500),
		ImagePos:      "50% 50%",
		ImageAlt:      in.text("alt", 240),
		Cover:         oneOf(str(in["cover"]), covers, covers[0]),
		Page:          in.text("page", 120),
		Registration:  oneOf(str(in["registration"]), []string{"form", "link", "closed"}, "closed"),
		RegisterURL:   in.text("registerUrl", 500),
		NeedsApproval: in.truthy("needsApproval"),
		OnlineRound:   in.truthy("onlineRound"),
		Coins:         defaultCoins,
		Featured:      in.truthy("featured"),
		Published:     in.truthy("published"),
	}
	if pos := str(in["imagePos"]); imagePos.MatchString(pos) {
		e.ImagePos = pos
	}
	var err error
	if e.Online = in.truthy("online"); !e.Online {
		if e.City, e.Country, err = readPlace(in); err != nil {
			return nil, err
		}
	}
	e.Timezone = zoneOf(e.City, e.Country)
	if e.Place == "" {
		if e.Place = e.City; e.Online {
			e.Place = "Online"
		}
	}
	if e.StartsAt, err = in.date("startsAt"); err != nil {
		return nil, err
	}
	if e.EndsAt, err = in.date("endsAt"); err != nil {
		return nil, err
	}

	if length(e.Title) < 2 {
		return nil, failField(400, "Give the event a name.", "title")
	}
	if e.Slug == "" {
		return nil, failField(400, "The link needs at least one letter or number.", "slug")
	}
	switch {
	case e.DateTba:
		e.StartsAt, e.EndsAt = nil, nil
	case e.StartsAt == nil:
		return nil, failField(400, "Add a start time, or mark the date as not announced yet.", "startsAt")
	case e.EndsAt == nil:
		return nil, failField(400, "Add an end time. It decides when the event moves to Past.", "endsAt")
	case !e.EndsAt.After(*e.StartsAt):
		return nil, failField(400, "The end has to be after the start.", "endsAt")
	}
	if e.Image != "" && !localPath.MatchString(e.Image) {
		if e.Image, err = httpsURL(e.Image, "The picture link has to start with https://", "image"); err != nil {
			return nil, err
		}
	}
	if e.Page != "" && !sitePage.MatchString(e.Page) {
		return nil, failField(400, "A page on this site starts with /, for example /zerohack.", "page")
	}
	if e.Registration == "link" {
		e.RegisterURL, err = httpsURL(e.RegisterURL, "Add the full registration link, starting with https://", "registerUrl")
		if err != nil {
			return nil, err
		}
	}
	if v := in["coins"]; v != nil && v != "" {
		if e.Coins, err = wholeNumber(v, 0, 10_000, "Coins has to be a whole number up to 10000.", "coins"); err != nil {
			return nil, err
		}
	}
	if v := in["capacity"]; v != nil && v != "" {
		n, ok := number(v)
		if !ok || n != math.Trunc(n) || n < 1 || n > 100000 {
			return nil, failField(400, "Seats has to be a whole number above 0.", "capacity")
		}
		seats := int(n)
		e.Capacity = &seats
	}
	if e.Featured && e.Image == "" {
		return nil, failField(400, "A featured event needs a picture.", "image")
	}
	return e, nil
}

func slugTaken(err error) error {
	if mongo.IsDuplicateKeyError(err) {
		return failField(409, "Another event already uses this link.", "slug")
	}
	return err
}

func (s *Server) createEvent(ctx context.Context, in input) (adminEvent, error) {
	e, err := readEvent(in)
	if err != nil {
		return adminEvent{}, err
	}
	e.ID, e.CreatedAt = newID(), time.Now()
	e.UpdatedAt = e.CreatedAt
	if _, err := s.db.events.InsertOne(ctx, e); err != nil {
		return adminEvent{}, slugTaken(err)
	}
	return e.admin(), nil
}

func (s *Server) updateEvent(ctx context.Context, id string, in input) (adminEvent, error) {
	before, err := s.db.findEvent(ctx, goneEvent, bson.M{"_id": id})
	if err != nil {
		return adminEvent{}, err
	}
	// Past events added at launch may have no dates. Let them be edited without inventing one.
	undated := before.StartsAt == nil && !before.DateTba && !in.truthy("startsAt") && !in.truthy("endsAt") && !in.truthy("dateTba")
	if undated {
		in["dateTba"] = true
	}
	e, err := readEvent(in)
	if err != nil {
		return adminEvent{}, err
	}
	if undated {
		e.DateTba = false
	}
	if before.Slug == "zerohack" {
		e.Slug = before.Slug // its page looks the event up by this name
	}
	e.CommunityID, e.Community, e.Suspended = before.CommunityID, before.Community, before.Suspended
	e.ID, e.CreatedAt, e.UpdatedAt, e.counts = id, before.CreatedAt, time.Now(), before.counts
	done, err := s.db.events.UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": e})
	if err != nil {
		return adminEvent{}, slugTaken(err)
	}
	if done.MatchedCount == 0 {
		return adminEvent{}, fail(404, goneEvent)
	}
	return e.admin(), nil
}

// lockEvent makes other transactions on this event wait their turn, and returns the event with its current counts.
func (d *store) lockEvent(ctx context.Context, missing string, filter bson.M) (*event, error) {
	done, err := d.events.UpdateOne(ctx, filter, bson.M{"$inc": bson.M{"lock": 1}})
	if err != nil {
		return nil, err
	}
	if done.MatchedCount == 0 {
		return nil, fail(404, missing)
	}
	return d.findEvent(ctx, missing, filter)
}

func (s *Server) deleteEvent(ctx context.Context, id string) error {
	return s.db.transaction(ctx, func(ctx context.Context) error {
		e, err := s.db.lockEvent(ctx, goneEvent, bson.M{"_id": id})
		if err != nil {
			return err
		}
		if e.Slug == "zerohack" {
			return fail(409, "The Zero-Hack page uses this event for its form. Hide it instead.")
		}
		if e.Total > 0 {
			return fail(409, "People have registered for this event, so it cannot be deleted. Hide it instead.")
		}
		if err := s.db.removeRewards(ctx, id); err != nil {
			return err
		}
		_, err = s.db.events.DeleteOne(ctx, bson.M{"_id": id})
		return err
	})
}
