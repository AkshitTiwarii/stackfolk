package api

import (
	"cmp"
	"context"
	"crypto/rand"
	"errors"
	"math/big"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

var (
	tracks   = []string{"AI Agents", "Web3", "IoT", "Cybersecurity", "Open Innovation"}
	statuses = []string{"pending", "confirmed", "rejected", "cancelled"}
)

// holdsSeat lists the statuses that take up a seat.
var holdsSeat = []string{"confirmed", "pending"}

const pageSize = 50

var (
	// \s alone does not cover the spaces outside ASCII
	emailShape = regexp.MustCompile(`^[^\s\v\p{Z}\x{FEFF}@,;"<>]+@[^\s\v\p{Z}\x{FEFF}@,;"<>]+\.[^\s\v\p{Z}\x{FEFF}@,;"<>]+$`)
	linkShape  = regexp.MustCompile(`^[hH][tT][tT][pP][sS]?://[^\s\v\p{Z}\x{FEFF}]+$`)
	phoneShape = regexp.MustCompile(`^\+?[\d\s\v\p{Z}()-]{7,20}$`)
)

func readEmail(in input) (string, error) {
	email := strings.ToLower(trim(str(in["email"])))
	if length(email) > 254 || !emailShape.MatchString(email) {
		return "", failField(400, "Please enter a valid email address.", "email")
	}
	return email, nil
}

func readLink(in input, key string) (string, error) {
	link := in.text(key, 300)
	if link != "" && !linkShape.MatchString(link) {
		return "", failField(400, "The link has to start with http:// or https://", "link")
	}
	return link, nil
}

// No letters or digits that are easy to mix up when read out at a door
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

func newCode() (string, error) {
	code := []byte("SF-")
	for range 6 {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(alphabet))))
		if err != nil {
			return "", err
		}
		code = append(code, alphabet[n.Int64()])
	}
	return string(code), nil
}

// registration is one document in the registrations collection.
type registration struct {
	ID           string            `bson:"_id"`
	EventID      string            `bson:"eventId"`
	Code         string            `bson:"code"`
	Name         string            `bson:"name"`
	Email        string            `bson:"email"`
	Phone        string            `bson:"phone"`
	Organisation string            `bson:"organisation"`
	Link         string            `bson:"link"`
	Note         string            `bson:"note"`
	Answers      map[string]string `bson:"answers"`
	Status       string            `bson:"status"`
	CheckedInAt  *time.Time        `bson:"checkedInAt"`
	CreatedAt    time.Time         `bson:"createdAt"`
	MemberID     string            `bson:"memberId,omitempty"` // the account it belongs to, if any
	Selected     bool              `bson:"selected"`           // passed the online round
	Project      *project          `bson:"project,omitempty"`
}

// receipt is what the visitor gets back.
type receipt struct {
	Code   string `json:"code"`
	Name   string `json:"name"`
	Status string `json:"status"`
}

// source is where a registration comes from.
type source int

const (
	publicForm   source = iota
	zeroHackForm        // its event is not listed, but takes applications
	dashboard           // added by the team, also when the event is hidden, closed or full
)

// register saves one registration and returns the seats left, if the event has a limit.
// The event is locked, so the last seat can only be given away once.
func (s *Server) register(ctx context.Context, slug string, r *registration, from source) (seatsLeft *int, err error) {
	if r.Code, err = newCode(); err != nil {
		return nil, err
	}
	r.ID, r.CreatedAt = newID(), time.Now()
	if r.Answers == nil {
		r.Answers = map[string]string{}
	}
	err = s.db.transaction(ctx, func(ctx context.Context) error {
		e, err := s.db.lockEvent(ctx, noEvent, bson.M{"slug": slug})
		if err != nil {
			return err
		}
		if !e.visible() && from == publicForm {
			return fail(404, noEvent)
		}
		already, err := s.db.registrations.CountDocuments(ctx, bson.M{"eventId": e.ID, "email": r.Email})
		if err != nil {
			return err
		}
		if already > 0 {
			return failField(409, "This email is already registered for this event.", "email")
		}
		if !e.open() && from != dashboard {
			if e.Registration == "form" && e.full() {
				return fail(409, "All seats for this event are taken.")
			}
			return fail(409, "Registration for this event is closed.")
		}
		r.EventID, r.Status = e.ID, "confirmed"
		if e.NeedsApproval && from != dashboard {
			r.Status = "pending"
		}
		if e.Capacity != nil {
			left := *e.Capacity - e.Taken - 1
			seatsLeft = &left
		}
		_, err = s.db.registrations.InsertOne(ctx, r)
		return err
	})
	return seatsLeft, err
}

// registerForEvent takes the form of an event page, or the same fields from the dashboard.
func (s *Server) registerForEvent(ctx context.Context, slug string, in input, from source, memberID string) (*receipt, error) {
	r := &registration{
		MemberID:     memberID,
		Name:         in.text("name", 200),
		Phone:        in.text("phone", 40),
		Organisation: in.text("organisation", 120),
		Note:         in.text("note", 600),
	}
	if n := length(r.Name); n < 2 || n > 80 {
		return nil, failField(400, "Please enter your full name.", "name")
	}
	var err error
	if r.Email, err = readEmail(in); err != nil {
		return nil, err
	}
	if r.Phone != "" && !phoneShape.MatchString(r.Phone) {
		return nil, failField(400, "That phone number does not look right.", "phone")
	}
	if r.Link, err = readLink(in, "link"); err != nil {
		return nil, err
	}
	if _, err := s.register(ctx, slug, r, from); err != nil {
		return nil, err
	}
	return &receipt{r.Code, r.Name, r.Status}, nil
}

/* ── Zero-Hack keeps its own form and page ── */

type application struct {
	ID             string  `json:"id"`
	Name           string  `json:"name"`
	Track          string  `json:"track"`
	Role           string  `json:"role"`
	Status         string  `json:"status"`
	CreatedAt      *string `json:"createdAt"`
	SeatsRemaining *int    `json:"seatsRemaining"`
}

func (s *Server) applyToZeroHack(ctx context.Context, in input, memberID string) (*application, error) {
	r := &registration{MemberID: memberID, Name: in.text("name", 200), Note: in.text("ideaPitch", 600)}
	if n := length(r.Name); n < 2 || n > 80 {
		return nil, fail(400, "Please enter your full name (2 to 80 characters).")
	}
	var err error
	if r.Email, err = readEmail(in); err != nil {
		return nil, err
	}
	track := in.text("track", 40)
	if !slices.Contains(tracks, track) {
		return nil, fail(400, "Please select one of the five tracks.")
	}
	if r.Link, err = readLink(in, "githubUrl"); err != nil {
		return nil, err
	}
	role := or(in.text("role", 60), "Developer")
	r.Answers = map[string]string{"Track": track, "Role": role}
	if team := in.text("teamName", 60); team != "" {
		r.Answers["Team"] = team
	}
	seatsLeft, err := s.register(ctx, "zerohack", r, zeroHackForm)
	if err != nil {
		return nil, err
	}
	return &application{r.Code, r.Name, track, role, r.Status, iso(&r.CreatedAt), seatsLeft}, nil
}

type trackCount struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type summary struct {
	Event           string       `json:"event"`
	MaxSeats        int          `json:"maxSeats"`
	RegisteredCount int          `json:"registeredCount"`
	SeatsRemaining  int          `json:"seatsRemaining"`
	Tracks          []trackCount `json:"tracks"`
}

func (s *Server) zeroHackSummary(ctx context.Context) (*summary, error) {
	e, err := s.db.findEvent(ctx, noEvent, bson.M{"slug": "zerohack"})
	if err != nil {
		return nil, err
	}
	cursor, err := s.db.registrations.Aggregate(ctx, bson.A{
		bson.M{"$match": bson.M{"eventId": e.ID, "status": bson.M{"$in": holdsSeat}}},
		bson.M{"$group": bson.M{"_id": "$answers.Track", "n": bson.M{"$sum": 1}}},
	})
	if err != nil {
		return nil, err
	}
	var groups []struct {
		Track *string `bson:"_id"`
		N     int     `bson:"n"`
	}
	if err := cursor.All(ctx, &groups); err != nil {
		return nil, err
	}
	out := &summary{Event: e.Title, MaxSeats: 250}
	if e.Capacity != nil {
		out.MaxSeats = *e.Capacity
	}
	byTrack := map[string]int{}
	for _, g := range groups {
		out.RegisteredCount += g.N
		if g.Track != nil {
			byTrack[*g.Track] = g.N
		}
	}
	out.SeatsRemaining = max(0, out.MaxSeats-out.RegisteredCount)
	for _, name := range tracks {
		out.Tracks = append(out.Tracks, trackCount{name, byTrack[name]})
	}
	return out, nil
}

func (s *Server) subscribe(ctx context.Context, in input) error {
	email, err := readEmail(in)
	if err != nil {
		return err
	}
	// Same answer either way, so nobody can use this form to find out who is on the list.
	_, err = s.db.subscribers.InsertOne(ctx, bson.M{"_id": email, "createdAt": time.Now()})
	if mongo.IsDuplicateKeyError(err) {
		return nil
	}
	return err
}

/* ── Dashboard ── */

type registrationJSON struct {
	ID           string            `json:"id"`
	EventID      string            `json:"eventId"`
	Event        string            `json:"event"`
	Code         string            `json:"code"`
	Name         string            `json:"name"`
	Email        string            `json:"email"`
	Phone        string            `json:"phone"`
	Organisation string            `json:"organisation"`
	Link         string            `json:"link"`
	Note         string            `json:"note"`
	Answers      map[string]string `json:"answers"`
	Status       string            `json:"status"`
	Selected     bool              `json:"selected"`
	OnlineRound  bool              `json:"onlineRound"`
	Project      *project          `json:"project"`
	CheckedInAt  *string           `json:"checkedInAt"`
	CreatedAt    *string           `json:"createdAt"`
}

// shape adds the event names and gives the registrations the form the dashboard expects.
func (d *store) shape(ctx context.Context, list []registration) ([]registrationJSON, error) {
	events, err := find[event](ctx, d.events, bson.M{}, options.Find().SetProjection(bson.M{"title": 1, "onlineRound": 1}))
	if err != nil {
		return nil, err
	}
	titles, rounds := map[string]string{}, map[string]bool{}
	for _, e := range events {
		titles[e.ID], rounds[e.ID] = e.Title, e.OnlineRound
	}
	out := make([]registrationJSON, len(list))
	for i, r := range list {
		out[i] = registrationJSON{r.ID, r.EventID, titles[r.EventID], r.Code, r.Name, r.Email, r.Phone, r.Organisation,
			r.Link, r.Note, r.Answers, r.Status, r.Selected, rounds[r.EventID], r.Project, iso(r.CheckedInAt), iso(&r.CreatedAt)}
	}
	return out, nil
}

func filters(q url.Values) bson.M {
	filter := bson.M{}
	if v := q.Get("event"); v != "" {
		filter["eventId"] = v
	}
	if v := q.Get("status"); slices.Contains(statuses, v) {
		filter["status"] = v
	}
	if v := cut(trim(str(q.Get("q"))), 100); v != "" {
		contains := bson.Regex{Pattern: regexp.QuoteMeta(v), Options: "i"}
		var any bson.A
		for _, field := range []string{"name", "email", "code", "organisation", "phone"} {
			any = append(any, bson.M{field: contains})
		}
		filter["$or"] = any
	}
	return filter
}

type registrationPage struct {
	Registrations []registrationJSON `json:"registrations"`
	Total         int                `json:"total"`
	Page          int                `json:"page"`
	Pages         int                `json:"pages"`
}

func (s *Server) listRegistrations(ctx context.Context, q url.Values) (*registrationPage, error) {
	filter := filters(q)
	page, _ := strconv.Atoi(q.Get("page"))
	page = min(max(page, 1), 1_000_000)
	list, err := find[registration](ctx, s.db.registrations, filter, options.Find().
		SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: 1}}).
		SetLimit(pageSize).SetSkip(int64(page-1)*pageSize))
	if err != nil {
		return nil, err
	}
	total, err := s.db.registrations.CountDocuments(ctx, filter)
	if err != nil {
		return nil, err
	}
	shaped, err := s.db.shape(ctx, list)
	if err != nil {
		return nil, err
	}
	return &registrationPage{shaped, int(total), page, max(1, (int(total)+pageSize-1)/pageSize)}, nil
}

const noRegistration = "That registration no longer exists."

func (s *Server) updateRegistration(ctx context.Context, id string, in input) (*registrationJSON, error) {
	set := bson.M{}
	if v, sent := in["status"]; sent {
		status, _ := v.(string)
		if !slices.Contains(statuses, status) {
			return nil, fail(400, "That status is not valid.")
		}
		set["status"] = status
	}
	if _, sent := in["checkedIn"]; sent {
		set["checkedInAt"] = nil
		if in.truthy("checkedIn") {
			// Keep the first time if they were checked in already
			set["checkedInAt"] = bson.M{"$ifNull": bson.A{"$checkedInAt", "$$NOW"}}
		}
	}
	if _, sent := in["selected"]; sent {
		set["selected"] = in.truthy("selected")
	}
	if len(set) == 0 {
		return nil, fail(400, "Nothing to change.")
	}
	var r registration
	err := s.db.registrations.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.A{bson.M{"$set": set}},
		options.FindOneAndUpdate().SetReturnDocument(options.After)).Decode(&r)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, noRegistration)
	}
	if err != nil {
		return nil, err
	}
	if _, sent := in["checkedIn"]; sent {
		if _, err := s.db.settleCoins(ctx, r.ID); err != nil {
			return nil, err
		}
	}
	shaped, err := s.db.shape(ctx, []registration{r})
	if err != nil {
		return nil, err
	}
	return &shaped[0], nil
}

// addRegistration is for people the team adds by hand, for example at the door.
func (s *Server) addRegistration(ctx context.Context, in input) (*receipt, error) {
	e, err := s.db.findEvent(ctx, goneEvent, bson.M{"_id": str(in["event"])})
	if err != nil {
		return nil, err
	}
	return s.registerForEvent(ctx, e.Slug, in, dashboard, "")
}

// updateRegistrations gives many registrations the same status, or marks them as selected.
func (s *Server) updateRegistrations(ctx context.Context, in input) (int64, error) {
	set := bson.M{}
	if _, sent := in["selected"]; sent {
		set["selected"] = in.truthy("selected")
	} else if status := str(in["status"]); slices.Contains(statuses, status) {
		set["status"] = status
	} else {
		return 0, fail(400, "That status is not valid.")
	}
	list, _ := in["ids"].([]any)
	if len(list) == 0 || len(list) > 500 {
		return 0, fail(400, "Choose between 1 and 500 registrations.")
	}
	ids := make([]string, len(list))
	for i, v := range list {
		ids[i] = str(v)
	}
	done, err := s.db.registrations.UpdateMany(ctx, bson.M{"_id": bson.M{"$in": ids}}, bson.M{"$set": set})
	if err != nil {
		return 0, err
	}
	return done.MatchedCount, nil
}

func (s *Server) deleteRegistration(ctx context.Context, id string) error {
	done, err := s.db.registrations.DeleteOne(ctx, bson.M{"_id": id})
	if err == nil && done.DeletedCount == 0 {
		return fail(404, noRegistration)
	}
	return err
}

type totals struct {
	Registrations int64 `json:"registrations"`
	Week          int64 `json:"week"`
	Pending       int64 `json:"pending"`
	Subscribers   int64 `json:"subscribers"`
	Members       int64 `json:"members"`
	Reports       int64 `json:"reports"`
	ChatReports   int64 `json:"chatReports"`
	Communities   int64 `json:"communities"` // waiting for approval
	Orders        int64 `json:"orders"`      // to be sent
}

func (s *Server) dashboardTotals(ctx context.Context) (t totals, err error) {
	for _, c := range []struct {
		to     *int64
		in     *mongo.Collection
		filter bson.M
	}{
		{&t.Registrations, s.db.registrations, bson.M{}},
		{&t.Week, s.db.registrations, bson.M{"createdAt": bson.M{"$gt": time.Now().AddDate(0, 0, -7)}}},
		{&t.Pending, s.db.registrations, bson.M{"status": "pending"}},
		{&t.Subscribers, s.db.subscribers, bson.M{}},
		{&t.Members, s.db.members, bson.M{}},
		{&t.Reports, s.db.reports, bson.M{}},
		{&t.ChatReports, s.db.messageReports, bson.M{}},
		{&t.Orders, s.db.orders, bson.M{"status": "placed"}},
		{&t.Communities, s.db.communities, bson.M{"status": "pending"}},
	} {
		if *c.to, err = c.in.CountDocuments(ctx, c.filter); err != nil {
			return t, err
		}
	}
	return t, nil
}

type subscriber struct {
	Email     string  `json:"email"`
	CreatedAt *string `json:"createdAt"`
}

func (s *Server) listSubscribers(ctx context.Context) ([]subscriber, error) {
	type doc struct {
		Email     string    `bson:"_id"`
		CreatedAt time.Time `bson:"createdAt"`
	}
	list, err := find[doc](ctx, s.db.subscribers, bson.M{}, options.Find().SetSort(bson.M{"createdAt": -1}))
	out := make([]subscriber, len(list))
	for i, d := range list {
		out[i] = subscriber{d.Email, iso(&d.CreatedAt)}
	}
	return out, err
}

func (s *Server) deleteSubscriber(ctx context.Context, email string) error {
	done, err := s.db.subscribers.DeleteOne(ctx, bson.M{"_id": email})
	if err == nil && done.DeletedCount == 0 {
		return fail(404, "That address is not on the list any more.")
	}
	return err
}

/* ── CSV ── */

// cell quotes one value. A cell that starts like a formula would run when the file is opened in Excel or Sheets.
func cell(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) {
		s = "'" + s
	}
	return `"` + strings.ReplaceAll(s, `"`, `""`) + `"`
}

func csv(rows [][]string) []byte {
	var b strings.Builder
	b.WriteString("\uFEFF") // so Excel reads it as UTF-8
	for _, row := range rows {
		for i, value := range row {
			if i > 0 {
				b.WriteByte(',')
			}
			b.WriteString(cell(value))
		}
		b.WriteString("\r\n")
	}
	return []byte(b.String())
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func (s *Server) registrationsCSV(ctx context.Context, q url.Values) ([]byte, error) {
	docs, err := find[registration](ctx, s.db.registrations, filters(q), options.Find().SetSort(bson.D{{Key: "createdAt", Value: 1}, {Key: "_id", Value: 1}}))
	if err != nil {
		return nil, err
	}
	list, err := s.db.shape(ctx, docs)
	if err != nil {
		return nil, err
	}
	// Every question that was answered at least once gets a column.
	var extra []string
	for _, r := range list {
		for key := range r.Answers {
			if !slices.Contains(extra, key) {
				extra = append(extra, key)
			}
		}
	}
	slices.SortFunc(extra, func(a, b string) int { return cmp.Or(cmp.Compare(len(a), len(b)), cmp.Compare(a, b)) })
	rows := [][]string{slices.Concat(
		[]string{"Code", "Event", "Name", "Email", "Phone", "College or company", "Link", "Note"},
		extra, []string{"Status", "Selected", "Project", "Checked in", "Registered"})}
	for _, r := range list {
		row := []string{r.Code, r.Event, r.Name, r.Email, r.Phone, r.Organisation, r.Link, r.Note}
		for _, key := range extra {
			row = append(row, r.Answers[key])
		}
		selected, built := "", ""
		if r.Selected {
			selected = "Yes"
		}
		if r.Project != nil {
			built = strings.TrimSpace(r.Project.Title + " " + r.Project.Repo + " " + r.Project.Demo)
		}
		rows = append(rows, append(row, r.Status, selected, built, deref(r.CheckedInAt), deref(r.CreatedAt)))
	}
	return csv(rows), nil
}

func (s *Server) subscribersCSV(ctx context.Context) ([]byte, error) {
	list, err := s.listSubscribers(ctx)
	rows := [][]string{{"Email", "Joined"}}
	for _, sub := range list {
		rows = append(rows, []string{sub.Email, deref(sub.CreatedAt)})
	}
	return csv(rows), err
}
