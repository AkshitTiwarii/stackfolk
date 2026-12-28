package api

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// People who come to an event scan a QR code there. That checks them in, gives them the vouchers of the
// sponsors and adds coins to their account. The team opens and closes the code for each event.

const (
	defaultCoins = 100
	qrMinutes    = 15 // how long a code works after it was shown, so there is time to sign in
	qrOpenHours  = 12 // it closes by itself after this
	maxCodes     = 5000
	noReward     = "That voucher no longer exists."
)

// reward is a voucher that a sponsor gives to everyone at an event.
type reward struct {
	ID        string    `bson:"_id" json:"id"`
	EventID   string    `bson:"eventId" json:"eventId"`
	Sponsor   string    `bson:"sponsor" json:"sponsor"`
	Title     string    `bson:"title" json:"title"`
	Details   string    `bson:"details" json:"details"`
	Link      string    `bson:"link" json:"link"`
	Code      string    `bson:"code" json:"code"`     // the same for everyone
	Unique    bool      `bson:"unique" json:"unique"` // or each person gets one from the list
	Expires   string    `bson:"expires" json:"expires"`
	Active    bool      `bson:"active" json:"active"`
	CreatedAt time.Time `bson:"createdAt" json:"-"`
}

// voucherCode is one code of a list. It belongs to nobody until it is given out.
type voucherCode struct {
	ID       string `bson:"_id"` // reward:code
	RewardID string `bson:"rewardId"`
	Code     string `bson:"code"`
	MemberID string `bson:"memberId"`
}

// voucher is a reward that a member received.
type voucher struct {
	ID        string    `bson:"_id"` // reward:member
	RewardID  string    `bson:"rewardId"`
	EventID   string    `bson:"eventId"`
	MemberID  string    `bson:"memberId"`
	Code      string    `bson:"code"`
	CreatedAt time.Time `bson:"createdAt"`
}

// coinEntry is one line in a member's coin history. The balance on the member always equals the sum of these.
type coinEntry struct {
	ID        string    `bson:"_id"`
	MemberID  string    `bson:"memberId"`
	Amount    int       `bson:"amount"`
	Reason    string    `bson:"reason"`
	CreatedAt time.Time `bson:"createdAt"`
}

type levelName struct {
	Name string `json:"name"`
	From int    `json:"from"`
}

// Levels depend on all coins ever earned, so spending them does not lower anyone's rank.
var levels = []levelName{{"Newcomer", 0}, {"Explorer", 100}, {"Builder", 300}, {"Maker", 700}, {"Pro", 1500}, {"Legend", 3000}}

func levelOf(earned int) (now levelName, next *levelName) {
	now = levels[0]
	for i, l := range levels {
		if i == 0 || earned >= l.From {
			now, next = l, nil
			if i+1 < len(levels) {
				next = &levels[i+1]
			}
		}
	}
	return now, next
}

func wholeNumber(v any, low, high int, message, field string) (int, error) {
	n, ok := number(v)
	if !ok || n != math.Trunc(n) || n < float64(low) || n > float64(high) {
		return 0, failField(400, message, field)
	}
	return int(n), nil
}

/* ── Coins ── */

// moveCoins adds a line to the history and changes the balance. It has to run in a transaction, after lockMember.
func (d *store) moveCoins(ctx context.Context, e coinEntry, earned int) error {
	e.CreatedAt = time.Now()
	if _, err := d.coins.InsertOne(ctx, e); err != nil {
		return err
	}
	_, err := d.members.UpdateOne(ctx, bson.M{"_id": e.MemberID}, bson.M{"$inc": bson.M{"coins": e.Amount, "earned": earned}})
	return err
}

// lockMember makes other transactions on this member wait, and returns the member.
func (d *store) lockMember(ctx context.Context, id string) (*member, error) {
	var m member
	err := d.members.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"lock": 1}},
		options.FindOneAndUpdate().SetReturnDocument(options.After)).Decode(&m)
	return &m, err
}

// settleCoins gives the coins for attending an event, once, or takes them back when a check-in is undone.
func (d *store) settleCoins(ctx context.Context, registrationID string) (coins int, err error) {
	err = d.transaction(ctx, func(ctx context.Context) error {
		coins = 0
		var reg registration
		if err := d.registrations.FindOne(ctx, bson.M{"_id": registrationID}).Decode(&reg); err != nil {
			return err
		}
		if reg.MemberID == "" {
			return nil // they get the coins when they add the registration to an account
		}
		var e event
		if err := d.events.FindOne(ctx, bson.M{"_id": reg.EventID}).Decode(&e); err != nil {
			return err
		}
		if _, err := d.lockMember(ctx, reg.MemberID); err != nil {
			return err
		}
		came, err := d.registrations.CountDocuments(ctx, bson.M{"eventId": reg.EventID, "memberId": reg.MemberID, "checkedInAt": bson.M{"$ne": nil}})
		if err != nil {
			return err
		}
		id := "event:" + reg.EventID + ":" + reg.MemberID
		var given coinEntry
		err = d.coins.FindOne(ctx, bson.M{"_id": id}).Decode(&given)
		has := err == nil
		if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
			return err
		}
		switch {
		case came > 0 && !has && e.Coins > 0:
			coins = e.Coins
			return d.moveCoins(ctx, coinEntry{ID: id, MemberID: reg.MemberID, Amount: e.Coins, Reason: "Attended " + e.Title}, e.Coins)
		case came == 0 && has:
			if _, err := d.coins.DeleteOne(ctx, bson.M{"_id": id}); err != nil {
				return err
			}
			_, err := d.members.UpdateOne(ctx, bson.M{"_id": reg.MemberID}, bson.M{"$inc": bson.M{"coins": -given.Amount, "earned": -given.Amount}})
			return err
		}
		return nil
	})
	if errors.Is(err, mongo.ErrNoDocuments) {
		return 0, nil // the account or the event is gone
	}
	return coins, err
}

/* ── The QR code ── */

// qrToken is what the QR code of an event contains during one minute. It cannot be guessed or made up,
// and a photo of it stops working soon.
func (s *Server) qrToken(eventID string, minute int64) string {
	mac := hmac.New(sha256.New, s.key)
	fmt.Fprintf(mac, "event-qr:%s:%d", eventID, minute)
	return strconv.FormatInt(minute, 36) + "-" + hex.EncodeToString(mac.Sum(nil))[:24]
}

func (s *Server) goodToken(eventID, token string, now time.Time) bool {
	first, _, _ := strings.Cut(token, "-")
	minute, err := strconv.ParseInt(first, 36, 64)
	if err != nil || s.key == nil {
		return false
	}
	age := now.Unix()/60 - minute
	return age >= 0 && age <= qrMinutes && same(token, s.qrToken(eventID, minute))
}

func (e *event) scannerOpen() bool { return e.ScannerUntil != nil && e.ScannerUntil.After(time.Now()) }

// openScanner releases the QR code of an event, or closes it.
func (s *Server) openScanner(r *request) error {
	change := bson.M{"$set": bson.M{"scannerUntil": time.Now().Add(qrOpenHours * time.Hour)}}
	if !r.body.truthy("open") {
		change = bson.M{"$unset": bson.M{"scannerUntil": ""}}
	}
	done, err := s.db.events.UpdateOne(r.Context(), bson.M{"_id": r.id}, change)
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(404, goneEvent)
	}
	return s.eventRewards(r)
}

type rewardRow struct {
	reward
	Given int `json:"given"`
	Left  int `json:"left"` // codes nobody has yet
}

// eventRewards is the team's page for one event: the vouchers, and the QR code while it is open.
func (s *Server) eventRewards(r *request) error {
	ctx := r.Context()
	e, err := s.db.findEvent(ctx, goneEvent, bson.M{"_id": r.id})
	if err != nil {
		return err
	}
	list, err := find[reward](ctx, s.db.rewards, bson.M{"eventId": e.ID}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: 1}, {Key: "_id", Value: 1}}))
	if err != nil {
		return err
	}
	rows := make([]rewardRow, len(list))
	for i, w := range list {
		rows[i].reward = w
		given, err := s.db.vouchers.CountDocuments(ctx, bson.M{"rewardId": w.ID})
		if err != nil {
			return err
		}
		left, err := s.db.voucherCodes.CountDocuments(ctx, bson.M{"rewardId": w.ID, "memberId": ""})
		if err != nil {
			return err
		}
		rows[i].Given, rows[i].Left = int(given), int(left)
	}
	out := object{"rewards": rows, "event": e.admin(), "open": e.scannerOpen(), "until": iso(e.ScannerUntil)}
	if e.scannerOpen() {
		out["path"] = "/claim/" + e.Slug + "/" + s.qrToken(e.ID, time.Now().Unix()/60)
	}
	return r.json(200, out)
}

type gift struct {
	ID      string  `json:"id"`
	Sponsor string  `json:"sponsor"`
	Title   string  `json:"title"`
	Details string  `json:"details"`
	Link    string  `json:"link"`
	Code    string  `json:"code"`
	Expires string  `json:"expires"`
	Event   string  `json:"event"`
	At      *string `json:"at"`
}

func (d *store) giftsOf(ctx context.Context, filter bson.M) ([]gift, error) {
	list, err := find[voucher](ctx, d.vouchers, filter, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: 1}}))
	if err != nil {
		return nil, err
	}
	var rewardIDs, eventIDs []string
	for _, v := range list {
		rewardIDs, eventIDs = append(rewardIDs, v.RewardID), append(eventIDs, v.EventID)
	}
	out := []gift{}
	if len(list) == 0 {
		return out, nil
	}
	rewards, err := find[reward](ctx, d.rewards, bson.M{"_id": bson.M{"$in": rewardIDs}})
	if err != nil {
		return nil, err
	}
	events, err := find[event](ctx, d.events, bson.M{"_id": bson.M{"$in": eventIDs}}, options.Find().SetProjection(bson.M{"title": 1}))
	if err != nil {
		return nil, err
	}
	for _, v := range list {
		g := gift{ID: v.RewardID, Code: v.Code, At: iso(&v.CreatedAt)}
		for _, w := range rewards {
			if w.ID == v.RewardID {
				g.Sponsor, g.Title, g.Details, g.Link, g.Expires = w.Sponsor, w.Title, w.Details, w.Link, w.Expires
			}
		}
		for _, e := range events {
			if e.ID == v.EventID {
				g.Event = e.Title
			}
		}
		out = append(out, g)
	}
	return out, nil
}

// giveVouchers hands out every voucher of the event that this member does not have yet.
// It returns the sponsors whose codes have run out.
func (d *store) giveVouchers(ctx context.Context, eventID, memberID string) (missed []string, err error) {
	err = d.transaction(ctx, func(ctx context.Context) error {
		missed = nil
		if _, err := d.lockMember(ctx, memberID); err != nil {
			return err
		}
		list, err := find[reward](ctx, d.rewards, bson.M{"eventId": eventID, "active": true})
		if err != nil {
			return err
		}
		for _, w := range list {
			v := voucher{w.ID + ":" + memberID, w.ID, eventID, memberID, w.Code, time.Now()}
			has, err := d.vouchers.CountDocuments(ctx, bson.M{"_id": v.ID})
			if err != nil {
				return err
			}
			if has > 0 {
				continue
			}
			if w.Unique {
				var c voucherCode
				err := d.voucherCodes.FindOneAndUpdate(ctx, bson.M{"rewardId": w.ID, "memberId": ""}, bson.M{"$set": bson.M{"memberId": memberID}}).Decode(&c)
				if errors.Is(err, mongo.ErrNoDocuments) {
					missed = append(missed, w.Sponsor)
					continue
				}
				if err != nil {
					return err
				}
				v.Code = c.Code
			}
			if _, err := d.vouchers.InsertOne(ctx, v); err != nil {
				return err
			}
		}
		return nil
	})
	return missed, err
}

// scan is what happens when someone at the event opens the QR code on their phone.
func (s *Server) scan(r *request, m *member) error {
	ctx := r.Context()
	if _, err := s.rateLimit(ctx, "scan:"+m.ID, 20, 10, "Too many attempts. Wait ten minutes and try again."); err != nil {
		return err
	}
	e, err := s.db.findEvent(ctx, noEvent, bson.M{"slug": r.id})
	if err != nil {
		return err
	}
	if !s.goodToken(e.ID, r.body.text("token", 60), time.Now()) {
		return failField(410, "This QR code is too old. Scan the one on the screen again.", "token")
	}
	if !e.scannerOpen() {
		return failField(409, "The team has closed this QR code.", "token")
	}
	mine, err := find[registration](ctx, s.db.registrations, bson.M{"eventId": e.ID, "memberId": m.ID})
	if err != nil {
		return err
	}
	if len(mine) == 0 {
		return failField(404, "Your account has no registration for "+e.Title+".", "registration")
	}
	i := slices.IndexFunc(mine, func(reg registration) bool {
		return reg.Status == "confirmed" && (!e.OnlineRound || reg.Selected || reg.CheckedInAt != nil)
	})
	if i < 0 {
		if slices.ContainsFunc(mine, func(reg registration) bool { return reg.Status == "confirmed" }) {
			return fail(403, "This event is for people selected in the online round. Ask the team at the desk if you were selected.")
		}
		return fail(403, "Your registration is not confirmed. Ask the team at the desk.")
	}
	reg := mine[i]
	if _, err := s.db.registrations.UpdateOne(ctx, bson.M{"_id": reg.ID}, bson.A{bson.M{"$set": bson.M{"checkedInAt": bson.M{"$ifNull": bson.A{"$checkedInAt", "$$NOW"}}}}}); err != nil {
		return err
	}
	coins, err := s.db.settleCoins(ctx, reg.ID)
	if err != nil {
		return err
	}
	missed, err := s.db.giveVouchers(ctx, e.ID, m.ID)
	if err != nil {
		return err
	}
	gifts, err := s.db.giftsOf(ctx, bson.M{"memberId": m.ID, "eventId": e.ID})
	if err != nil {
		return err
	}
	level, _ := levelOf(m.Earned + coins)
	before, _ := levelOf(m.Earned)
	return r.json(200, object{"event": e.Title, "coins": coins, "gifts": gifts, "missed": missed, "level": level.Name, "levelUp": level != before})
}

/* ── For members ── */

func (s *Server) myRewards(r *request, m *member) error {
	ctx := r.Context()
	gifts, err := s.db.giftsOf(ctx, bson.M{"memberId": m.ID})
	if err != nil {
		return err
	}
	history, err := find[coinEntry](ctx, s.db.coins, bson.M{"memberId": m.ID}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: 1}}).SetLimit(100))
	if err != nil {
		return err
	}
	lines := []object{}
	for _, c := range history {
		lines = append(lines, object{"id": c.ID, "amount": c.Amount, "reason": c.Reason, "at": iso(&c.CreatedAt)})
	}
	orders, err := s.ordersOf(ctx, bson.M{"memberId": m.ID}, 50)
	if err != nil {
		return err
	}
	level, next := levelOf(m.Earned)
	ahead, err := s.db.members.CountDocuments(ctx, bson.M{"earned": bson.M{"$gt": m.Earned}, "blocked": false})
	if err != nil {
		return err
	}
	out := object{"coins": m.Coins, "earned": m.Earned, "level": level, "next": next, "gifts": gifts, "history": lines, "orders": orders, "place": 0}
	if m.Earned > 0 {
		out["place"] = ahead + 1
	}
	return r.json(200, out)
}

// ranking lists the members who earned the most coins. People with the same number share a place.
func (s *Server) ranking(r *request) error {
	list, err := find[member](r.Context(), s.db.members, bson.M{"earned": bson.M{"$gt": 0}, "blocked": false},
		options.Find().SetSort(bson.D{{Key: "earned", Value: -1}, {Key: "handle", Value: 1}}).SetLimit(100))
	if err != nil {
		return err
	}
	out := []object{}
	place := 0
	for i, m := range list {
		if i == 0 || m.Earned != list[i-1].Earned {
			place = i + 1
		}
		level, _ := levelOf(m.Earned)
		out = append(out, object{"member": m.card(), "earned": m.Earned, "level": level.Name, "place": place})
	}
	return r.json(200, object{"members": out, "levels": levels})
}

// project is what someone built at an event.
type project struct {
	Title string `bson:"title" json:"title"`
	Text  string `bson:"text" json:"text"`
	Team  string `bson:"team" json:"team"`
	Repo  string `bson:"repo" json:"repo"`
	Demo  string `bson:"demo" json:"demo"`
}

func (s *Server) saveProject(r *request, m *member) error {
	p := &project{Title: r.body.text("title", 100), Text: r.body.text("text", 1000), Team: r.body.text("team", 200)}
	var err error
	for key, to := range map[string]*string{"repo": &p.Repo, "demo": &p.Demo} {
		if v := r.body.text(key, 300); v != "" {
			if *to, err = httpsURL(v, "Links have to start with https://", key); err != nil {
				return err
			}
		}
	}
	change := bson.M{"$set": bson.M{"project": p}}
	if *p == (project{}) {
		change = bson.M{"$unset": bson.M{"project": ""}}
	} else if length(p.Title) < 2 {
		return failField(400, "Give the project a name.", "title")
	}
	done, err := s.db.registrations.UpdateOne(r.Context(), bson.M{"_id": r.id, "memberId": m.ID, "status": "confirmed"}, change)
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(404, "You can add a project to events where your registration is confirmed.")
	}
	return r.json(200, object{"ok": true})
}

/* ── For the team ── */

func readReward(in input) (*reward, error) {
	w := &reward{
		Sponsor: in.text("sponsor", 80), Title: in.text("title", 100), Details: in.text("details", 600),
		Code: in.text("code", 200), Unique: in.truthy("unique"), Expires: in.text("expires", 10), Active: in.truthy("active"),
	}
	if w.Sponsor == "" {
		return nil, failField(400, "Who gives this voucher?", "sponsor")
	}
	if w.Title == "" {
		return nil, failField(400, "Say what the voucher is worth, for example $50 in credits.", "title")
	}
	if w.Expires != "" {
		if _, err := time.Parse(time.DateOnly, w.Expires); err != nil {
			return nil, failField(400, "That date is not valid.", "expires")
		}
	}
	if link := in.text("link", 300); link != "" {
		var err error
		if w.Link, err = httpsURL(link, "The link has to start with https://", "link"); err != nil {
			return nil, err
		}
	}
	if w.Unique {
		w.Code = ""
	} else if w.Code == "" && w.Link == "" {
		return nil, failField(400, "Add a code or a link, so people can use the voucher.", "code")
	}
	return w, nil
}

// addCodes stores new codes from a list with one on each line. Codes that are there already stay as they are.
func (s *Server) addCodes(ctx context.Context, rewardID, lines string) error {
	var codes []any
	seen := map[string]bool{}
	for line := range strings.Lines(lines) {
		code := cut(trim(line), 200)
		if code == "" || seen[code] {
			continue
		}
		seen[code] = true
		codes = append(codes, voucherCode{rewardID + ":" + code, rewardID, code, ""})
	}
	if len(codes) == 0 {
		return nil
	}
	if len(codes) > maxCodes {
		return failField(400, "Add at most 5000 codes at once.", "codes")
	}
	_, err := s.db.voucherCodes.InsertMany(ctx, codes, options.InsertMany().SetOrdered(false))
	if mongo.IsDuplicateKeyError(err) {
		return nil
	}
	return err
}

func (s *Server) createReward(r *request) error {
	ctx := r.Context()
	w, err := readReward(r.body)
	if err != nil {
		return err
	}
	if _, err := s.db.findEvent(ctx, goneEvent, bson.M{"_id": r.id}); err != nil {
		return err
	}
	w.ID, w.EventID, w.CreatedAt = newID(), r.id, time.Now()
	if err := s.addCodes(ctx, w.ID, str(r.body["codes"])); err != nil {
		return err
	}
	if _, err := s.db.rewards.InsertOne(ctx, w); err != nil {
		return err
	}
	return s.eventRewards(r)
}

func (s *Server) updateReward(r *request) error {
	ctx := r.Context()
	w, err := readReward(r.body)
	if err != nil {
		return err
	}
	var before reward
	err = s.db.rewards.FindOne(ctx, bson.M{"_id": r.id}).Decode(&before)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return fail(404, noReward)
	}
	if err != nil {
		return err
	}
	given, err := s.db.vouchers.CountDocuments(ctx, bson.M{"rewardId": r.id})
	if err != nil {
		return err
	}
	if given > 0 && w.Unique != before.Unique {
		return failField(409, "People already have this voucher, so the kind of code cannot change. Add a new voucher instead.", "code")
	}
	if err := s.addCodes(ctx, before.ID, str(r.body["codes"])); err != nil {
		return err
	}
	w.ID, w.EventID, w.CreatedAt = before.ID, before.EventID, before.CreatedAt
	if _, err := s.db.rewards.ReplaceOne(ctx, bson.M{"_id": before.ID}, w); err != nil {
		return err
	}
	// A corrected code also reaches the people who have the voucher
	if !w.Unique && w.Code != before.Code {
		if _, err := s.db.vouchers.UpdateMany(ctx, bson.M{"rewardId": w.ID}, bson.M{"$set": bson.M{"code": w.Code}}); err != nil {
			return err
		}
	}
	r.id = before.EventID
	return s.eventRewards(r)
}

func (s *Server) deleteReward(r *request) error {
	ctx := r.Context()
	given, err := s.db.vouchers.CountDocuments(ctx, bson.M{"rewardId": r.id})
	if err != nil {
		return err
	}
	if given > 0 {
		return fail(409, "People already have this voucher. Switch it off instead.")
	}
	if _, err := s.db.rewards.DeleteOne(ctx, bson.M{"_id": r.id}); err != nil {
		return err
	}
	if _, err := s.db.voucherCodes.DeleteMany(ctx, bson.M{"rewardId": r.id}); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

// removeRewards cleans up after a deleted event. Vouchers that people already have keep working.
func (d *store) removeRewards(ctx context.Context, eventID string) error {
	list, err := find[reward](ctx, d.rewards, bson.M{"eventId": eventID})
	if err != nil {
		return err
	}
	for _, w := range list {
		given, err := d.vouchers.CountDocuments(ctx, bson.M{"rewardId": w.ID})
		if err != nil {
			return err
		}
		if _, err := d.voucherCodes.DeleteMany(ctx, bson.M{"rewardId": w.ID, "memberId": ""}); err != nil {
			return err
		}
		if given > 0 {
			continue
		}
		if _, err := d.rewards.DeleteOne(ctx, bson.M{"_id": w.ID}); err != nil {
			return err
		}
	}
	return nil
}
