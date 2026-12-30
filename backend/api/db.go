package api

import (
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

const schemaVersion = 16

// The events the site launched with, plus Zero-Hack. They are added once, to an empty database.
//
//go:embed seed.json
var seedJSON []byte

// store is an open database.
type store struct {
	client         *mongo.Client
	meta           *mongo.Collection
	events         *mongo.Collection
	registrations  *mongo.Collection
	subscribers    *mongo.Collection // _id is the email address
	images         *mongo.Collection
	content        *mongo.Collection // edited parts of the site, one document each
	members        *mongo.Collection
	sessions       *mongo.Collection
	posts          *mongo.Collection
	likes          *mongo.Collection
	follows        *mongo.Collection
	notifications  *mongo.Collection
	reports        *mongo.Collection
	communities    *mongo.Collection
	joined         *mongo.Collection // who is in which community
	rewards        *mongo.Collection
	voucherCodes   *mongo.Collection
	vouchers       *mongo.Collection
	coins          *mongo.Collection
	products       *mongo.Collection
	orders         *mongo.Collection
	chats          *mongo.Collection
	messages       *mongo.Collection
	blocks         *mongo.Collection // between members, shaped like follows
	messageReports *mongo.Collection
	calls          *mongo.Collection
	roomMessages   *mongo.Collection
	voiceRooms     *mongo.Collection
	rateHits       *mongo.Collection
	interactions   *mongo.Collection
	userSignals    *mongo.Collection
}

// Connect opens the database if it is not open yet. A failed attempt is tried again on the next request.
func (s *Server) Connect() error {
	s.opening.Lock()
	defer s.opening.Unlock()
	if s.db != nil {
		return nil
	}
	if s.mongoURI == "" {
		return fail(503, "The database is not connected yet.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	db, err := open(ctx, s.mongoURI, !s.vercel)
	if err != nil {
		log.Print("[db] ", err)
		return fail(503, "The database cannot be reached right now. Please try again in a minute.")
	}
	s.db = db
	return nil
}

// Close disconnects from the database.
func (s *Server) Close(ctx context.Context) {
	if s.db != nil {
		_ = s.db.client.Disconnect(ctx)
	}
}

// databaseName is the name in the connection string, or "stackfolk" when it has none.
func databaseName(uri string) string {
	_, rest, _ := strings.Cut(uri, "://")
	_, path, _ := strings.Cut(rest, "/")
	name, _, _ := strings.Cut(path, "?")
	return or(name, "stackfolk")
}

func open(ctx context.Context, uri string, keepWarm bool) (_ *store, err error) {
	opts := options.Client().ApplyURI(uri).
		SetAppName("stackfolk").
		SetMaxPoolSize(30).
		SetMaxConnIdleTime(2 * time.Minute).
		SetServerSelectionTimeout(8 * time.Second)
	if keepWarm {
		opts.SetMinPoolSize(2)
	}
	if keepWarm {
		// A server that keeps running holds a few connections ready, because a new one can take seconds on a slow network
		opts.SetMinPoolSize(4).SetMaxConnIdleTime(30 * time.Minute)
	}
	client, err := mongo.Connect(opts)
	if err != nil {
		return nil, err
	}
	defer func() {
		if err != nil {
			_ = client.Disconnect(context.Background())
		}
	}()

	db := client.Database(databaseName(uri))
	var hello struct {
		SetName string `bson:"setName"`
		Msg     string `bson:"msg"`
	}
	if err := db.RunCommand(ctx, bson.M{"hello": 1}).Decode(&hello); err != nil {
		return nil, err
	}
	if hello.SetName == "" && hello.Msg != "isdbgrid" {
		return nil, errors.New("this MongoDB runs on its own, without a replica set, so it cannot do transactions. Use MongoDB Atlas, or start mongod with --replSet")
	}

	d := &store{
		client:         client,
		meta:           db.Collection("meta"),
		events:         db.Collection("events"),
		registrations:  db.Collection("registrations"),
		subscribers:    db.Collection("subscribers"),
		images:         db.Collection("images"),
		content:        db.Collection("content"),
		members:        db.Collection("members"),
		sessions:       db.Collection("sessions"),
		posts:          db.Collection("posts"),
		likes:          db.Collection("likes"),
		follows:        db.Collection("follows"),
		notifications:  db.Collection("notifications"),
		reports:        db.Collection("reports"),
		communities:    db.Collection("communities"),
		joined:         db.Collection("community_members"),
		rewards:        db.Collection("rewards"),
		voucherCodes:   db.Collection("voucher_codes"),
		vouchers:       db.Collection("vouchers"),
		coins:          db.Collection("coins"),
		products:       db.Collection("products"),
		orders:         db.Collection("orders"),
		chats:          db.Collection("chats"),
		messages:       db.Collection("messages"),
		blocks:         db.Collection("blocks"),
		messageReports: db.Collection("message_reports"),
		calls:          db.Collection("calls"),
		roomMessages:   db.Collection("room_messages"),
		voiceRooms:     db.Collection("voice_rooms"),
		rateHits:       db.Collection("rate_hits"),
		interactions:   db.Collection("interactions"),
		userSignals:    db.Collection("user_signals"),
	}
	return d, d.setUp(ctx)
}

// setUp makes the indexes and adds the first events. It is safe for two servers to do this at once.
func (d *store) setUp(ctx context.Context) error {
	var meta struct {
		Version int `bson:"version"`
	}
	err := d.meta.FindOne(ctx, bson.M{"_id": "schema"}).Decode(&meta)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return err
	}
	if meta.Version == schemaVersion {
		return nil
	}
	expires := func(key string, seconds int32) mongo.IndexModel {
		return mongo.IndexModel{Keys: ascending(key), Options: options.Index().SetExpireAfterSeconds(seconds)}
	}
	newest := func(keys ...string) mongo.IndexModel {
		return mongo.IndexModel{Keys: append(ascending(keys...), bson.E{Key: "createdAt", Value: -1}, bson.E{Key: "_id", Value: -1})}
	}
	sparse := func(key string) mongo.IndexModel {
		return mongo.IndexModel{Keys: ascending(key), Options: options.Index().SetSparse(true)}
	}
	uniqueSparse := func(key string) mongo.IndexModel {
		return mongo.IndexModel{Keys: ascending(key), Options: options.Index().SetUnique(true).SetSparse(true)}
	}
	unique := func(keys ...string) mongo.IndexModel {
		return mongo.IndexModel{Keys: ascending(keys...), Options: options.Index().SetUnique(true)}
	}
	for _, c := range []struct {
		in      *mongo.Collection
		indexes []mongo.IndexModel
	}{
		{d.events, []mongo.IndexModel{unique("slug"), {Keys: ascending("communityId")}}},
		{d.communities, []mongo.IndexModel{unique("slug"), {Keys: ascending("ownerId")}}},
		{d.joined, []mongo.IndexModel{{Keys: ascending("communityId")}, {Keys: ascending("memberId")}}},
		{d.rewards, []mongo.IndexModel{{Keys: ascending("eventId")}}},
		{d.voucherCodes, []mongo.IndexModel{{Keys: ascending("rewardId", "memberId")}}},
		{d.vouchers, []mongo.IndexModel{newest("memberId"), {Keys: ascending("rewardId")}}},
		{d.coins, []mongo.IndexModel{newest("memberId")}},
		{d.products, []mongo.IndexModel{{Keys: ascending("active", "price")}}},
		{d.orders, []mongo.IndexModel{newest(), newest("memberId")}},
		{d.registrations, []mongo.IndexModel{unique("eventId", "email"), unique("code"), {Keys: ascending("memberId")}, {Keys: bson.D{{Key: "createdAt", Value: -1}}}}},
		{d.rateHits, []mongo.IndexModel{
			{Keys: ascending("key", "at")},
			expires("at", 24*60*60),
		}},
		{d.members, []mongo.IndexModel{unique("handle"), unique("email"), uniqueSparse("googleId"), {Keys: ascending("interests")}, {Keys: bson.D{{Key: "earned", Value: -1}}}, {Keys: ascending("country", "city")}, {Keys: ascending("seenAt")}, {Keys: bson.D{{Key: "createdAt", Value: -1}}}}},
		{d.sessions, []mongo.IndexModel{expires("expiresAt", 0), {Keys: ascending("memberId")}}},
		{d.posts, []mongo.IndexModel{newest(), newest("authorId"), newest("tags"), newest("replyTo"), newest("kind"), newest("eventSlug"), newest("eventSlug", "kind"), newest("authorId", "project")}},
		{d.likes, []mongo.IndexModel{{Keys: ascending("postId")}, {Keys: ascending("memberId")}}},
		{d.follows, []mongo.IndexModel{{Keys: ascending("from")}, {Keys: ascending("to")}}},
		{d.notifications, []mongo.IndexModel{newest("memberId"), expires("createdAt", 90*24*60*60), {Keys: ascending("postId")}, {Keys: ascending("actorId")}}},
		{d.chats, []mongo.IndexModel{{Keys: bson.D{{Key: "members", Value: 1}, {Key: "lastAt", Value: -1}}}}},
		{d.messages, []mongo.IndexModel{newest("chat"), {Keys: ascending("to", "read")}, {Keys: ascending("from")}, sparse("photo")}},
		{d.blocks, []mongo.IndexModel{{Keys: ascending("from")}, {Keys: ascending("to")}}},
		{d.messageReports, []mongo.IndexModel{newest(), {Keys: ascending("aboutId")}}},
		{d.calls, []mongo.IndexModel{{Keys: ascending("to", "status")}, {Keys: ascending("from")}, expires("createdAt", 24*60*60)}},
		{d.roomMessages, []mongo.IndexModel{newest("communityId", "room"), newest("communityId", "room", "thread"), {Keys: ascending("authorId")}, sparse("photo")}},
		{d.voiceRooms, []mongo.IndexModel{expires("updatedAt", 60), {Keys: ascending("communityId")}}},
		{d.images, []mongo.IndexModel{sparse("scope")}},
		{d.reports, []mongo.IndexModel{{Keys: ascending("postId")}}},
		{d.interactions, []mongo.IndexModel{newest("memberId"), {Keys: ascending("postId")}, expires("createdAt", 60*24*60*60)}},
	} {
		if _, err := c.in.Indexes().CreateMany(ctx, c.indexes); err != nil {
			return fmt.Errorf("indexes of %s: %w", c.in.Name(), err)
		}
	}

	// Version 3 gave events a city and a country
	if meta.Version > 0 && meta.Version < 3 {
		old, err := find[event](ctx, d.events, bson.M{"country": nil})
		if err != nil {
			return err
		}
		for _, e := range old {
			e.locate()
			_, err := d.events.UpdateOne(ctx, bson.M{"_id": e.ID}, bson.M{"$set": bson.M{
				"city": e.City, "country": e.Country, "online": e.Online, "timezone": e.Timezone,
			}})
			if err != nil {
				return err
			}
		}
	}

	// Version 4 dropped the AppStorm page. The event itself stays.
	if _, err := d.events.UpdateMany(ctx, bson.M{"page": "/appstorm"}, bson.M{"$set": bson.M{"page": ""}}); err != nil {
		return err
	}

	// Version 5 added coins. People who were checked in before get theirs too.
	if meta.Version > 0 && meta.Version < 5 {
		if _, err := d.events.UpdateMany(ctx, bson.M{"coins": nil, "communityId": nil}, bson.M{"$set": bson.M{"coins": defaultCoins}}); err != nil {
			return err
		}
		came, err := find[registration](ctx, d.registrations, bson.M{"checkedInAt": bson.M{"$ne": nil}, "memberId": bson.M{"$gt": ""}})
		if err != nil {
			return err
		}
		for _, reg := range came {
			if _, err := d.settleCoins(ctx, reg.ID); err != nil {
				return err
			}
		}
	}

	// Version 9 added badges to the shop. Later versions must not bring back deleted ones.
	if meta.Version < 9 {
		if err := d.addFirstBadges(ctx); err != nil {
			return err
		}
	}

	// Version 16 added the founder's gold tick. It belongs to the account, not to the username, which can change hands.
	if meta.Version > 0 && meta.Version < 16 {
		n, err := d.members.CountDocuments(ctx, bson.M{"founder": true})
		if err != nil {
			return err
		}
		if n == 0 {
			if _, err := d.members.UpdateOne(ctx, bson.M{"handle": "rajan"}, bson.M{"$set": bson.M{"founder": true}}); err != nil {
				return err
			}
		}
	}

	// Only a new database gets the first events. Later versions must not bring back deleted ones.
	if meta.Version > 0 {
		_, err = d.meta.UpdateOne(ctx, bson.M{"_id": "schema"}, bson.M{"$set": bson.M{"version": schemaVersion}})
		return err
	}
	var events []event
	if err := json.Unmarshal(seedJSON, &events); err != nil {
		return err
	}
	now := time.Now()
	for _, e := range events {
		e.locate()
		e.ID, e.CreatedAt, e.UpdatedAt, e.Coins = newID(), now, now, defaultCoins
		_, err := d.events.UpdateOne(ctx, bson.M{"slug": e.Slug}, bson.M{"$setOnInsert": e}, options.UpdateOne().SetUpsert(true))
		if err != nil && !mongo.IsDuplicateKeyError(err) {
			return err
		}
	}
	_, err = d.meta.UpdateOne(ctx, bson.M{"_id": "schema"}, bson.M{"$set": bson.M{"version": schemaVersion}}, options.UpdateOne().SetUpsert(true))
	return err
}

func ascending(keys ...string) bson.D {
	var d bson.D
	for _, k := range keys {
		d = append(d, bson.E{Key: k, Value: 1})
	}
	return d
}

// transaction runs fn, again if another request changed the same event at the same moment.
func (d *store) transaction(ctx context.Context, fn func(ctx context.Context) error) error {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	session, err := d.client.StartSession()
	if err != nil {
		return err
	}
	defer session.EndSession(context.Background())
	_, err = session.WithTransaction(ctx, func(ctx context.Context) (any, error) { return nil, fn(ctx) })
	return err
}

// find reads every matching document.
func find[T any](ctx context.Context, in *mongo.Collection, filter any, opts ...options.Lister[options.FindOptions]) ([]T, error) {
	cursor, err := in.Find(ctx, filter, opts...)
	if err != nil {
		return nil, err
	}
	list := []T{}
	return list, cursor.All(ctx, &list)
}

// newID makes a random (version 4) UUID.
func newID() string {
	var b [16]byte
	_, _ = rand.Read(b[:]) // never fails
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}
