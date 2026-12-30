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

// The shop, where members spend their coins. No money is involved.

const noProduct = "That product is not in the shop any more."

type product struct {
	ID        string    `bson:"_id" json:"id"`
	Name      string    `bson:"name" json:"name"`
	Details   string    `bson:"details" json:"details"`
	Image     string    `bson:"image" json:"image"`
	Price     int       `bson:"price" json:"price"`
	Stock     int       `bson:"stock" json:"stock"`
	Sizes     []string  `bson:"sizes" json:"sizes"`
	Active    bool      `bson:"active" json:"active"`
	CreatedAt time.Time `bson:"createdAt" json:"-"`

	// A badge goes on the profile. It has no stock, sizes or delivery.
	Kind string `bson:"kind" json:"kind"` // "badge", or "" for something to send
	For  string `bson:"for" json:"for"`   // one of roles, or "" for everyone
	Icon string `bson:"icon" json:"icon"`
}

var orderStatuses = []string{"placed", "shipped", "delivered", "cancelled"}

type order struct {
	ID        string    `bson:"_id" json:"id"`
	MemberID  string    `bson:"memberId" json:"-"`
	ProductID string    `bson:"productId" json:"-"`
	Product   string    `bson:"product" json:"product"`
	Size      string    `bson:"size" json:"size"`
	Price     int       `bson:"price" json:"price"`
	Name      string    `bson:"name" json:"name"`
	Phone     string    `bson:"phone" json:"phone"`
	Address   string    `bson:"address" json:"address"`
	Status    string    `bson:"status" json:"status"`
	Note      string    `bson:"note" json:"note"` // from the team, such as a tracking number
	CreatedAt time.Time `bson:"createdAt" json:"-"`

	At     *string     `bson:"-" json:"at"`
	Member *memberCard `bson:"-" json:"member,omitempty"`
	Email  string      `bson:"-" json:"email,omitempty"`
}

func (s *Server) products(ctx context.Context, filter bson.M) ([]product, error) {
	return find[product](ctx, s.db.products, filter, options.Find().SetSort(bson.D{{Key: "price", Value: 1}, {Key: "_id", Value: 1}}))
}

func (s *Server) shop(r *request) error {
	list, err := s.products(r.Context(), bson.M{"active": true})
	if err != nil {
		return err
	}
	out := object{"products": list, "coins": 0, "owned": []string{}, "groups": []string{}}
	m, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	if m != nil {
		owned := []string{}
		for _, b := range m.Badges {
			owned = append(owned, b.ID)
		}
		groups, err := s.groupsOf(r.Context(), m)
		if err != nil {
			return err
		}
		out["coins"], out["owned"], out["groups"] = m.Coins, owned, groups
	}
	return r.json(200, out)
}

func (s *Server) ordersOf(ctx context.Context, filter bson.M, limit int64) ([]order, error) {
	list, err := find[order](ctx, s.db.orders, filter, options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}, {Key: "_id", Value: 1}}).SetLimit(limit))
	for i := range list {
		list[i].At = iso(&list[i].CreatedAt)
	}
	return list, err
}

// buy takes the coins and one piece from the stock together, or neither.
func (s *Server) buy(r *request, m *member) error {
	badges, err := s.db.products.CountDocuments(r.Context(), bson.M{"_id": r.id, "kind": "badge"})
	if err != nil {
		return err
	}
	if badges > 0 {
		return s.buyBadge(r, m)
	}
	in := r.body
	o := order{ID: newID(), MemberID: m.ID, ProductID: r.id, Size: in.text("size", 20), Name: in.text("name", 80), Phone: in.text("phone", 40),
		Address: in.text("address", 400), Status: "placed", CreatedAt: time.Now()}
	if length(o.Name) < 2 {
		return failField(400, "Who should we send it to?", "name")
	}
	if !phoneShape.MatchString(o.Phone) {
		return failField(400, "Add a phone number for the delivery.", "phone")
	}
	if length(o.Address) < 15 {
		return failField(400, "Add the full address, with city and PIN code.", "address")
	}
	err = s.db.transaction(r.Context(), func(ctx context.Context) error {
		who, err := s.db.lockMember(ctx, m.ID)
		if err != nil {
			return err
		}
		var p product
		err = s.db.products.FindOneAndUpdate(ctx, bson.M{"_id": r.id, "active": true}, bson.M{"$inc": bson.M{"stock": -1}}).Decode(&p) // p is from before
		if errors.Is(err, mongo.ErrNoDocuments) {
			return fail(404, noProduct)
		}
		if err != nil {
			return err
		}
		if p.Stock < 1 {
			return fail(409, "This is sold out.")
		}
		if len(p.Sizes) > 0 && !slices.Contains(p.Sizes, o.Size) {
			return failField(400, "Choose a size.", "size")
		}
		if len(p.Sizes) == 0 {
			o.Size = ""
		}
		if shown, ok := number(in["price"]); ok && int(shown) != p.Price {
			return fail(409, "The price has changed. Load the page again.")
		}
		if who.Coins < p.Price {
			return fail(409, "You do not have enough coins for this yet.")
		}
		o.Product, o.Price = p.Name, p.Price
		if _, err := s.db.orders.InsertOne(ctx, o); err != nil {
			return err
		}
		return s.db.moveCoins(ctx, coinEntry{ID: "order:" + o.ID, MemberID: m.ID, Amount: -p.Price, Reason: p.Name}, 0)
	})
	if err != nil {
		return err
	}
	return r.json(201, object{"order": o})
}

/* ── For the team ── */

func (s *Server) adminShop(r *request) error {
	ctx := r.Context()
	list, err := s.products(ctx, bson.M{})
	if err != nil {
		return err
	}
	orders, err := s.ordersOf(ctx, bson.M{}, 300)
	if err != nil {
		return err
	}
	ids := make([]string, len(orders))
	for i := range orders {
		ids[i] = orders[i].MemberID
	}
	people, err := s.membersByID(ctx, ids)
	if err != nil {
		return err
	}
	for i := range orders {
		if m := people[orders[i].MemberID]; m != nil {
			card := m.card()
			orders[i].Member, orders[i].Email = &card, m.Email
		}
	}
	return r.json(200, object{"products": list, "orders": orders})
}

func readProduct(in input) (*product, error) {
	p := &product{Name: in.text("name", 80), Details: in.text("details", 600), Image: in.text("image", 100), Active: in.truthy("active"), Sizes: []string{}}
	if length(p.Name) < 2 {
		return nil, failField(400, "Give the product a name.", "name")
	}
	var err error
	if p.Price, err = wholeNumber(in["price"], 1, 1_000_000, "The price has to be a whole number of coins above 0.", "price"); err != nil {
		return nil, err
	}
	if str(in["kind"]) == "badge" {
		p.Kind, p.For, p.Icon, p.Image = "badge", str(in["for"]), str(in["icon"]), ""
		if p.For != "" && !slices.Contains(roles, p.For) {
			return nil, failField(400, "Choose who the badge is for.", "for")
		}
		if !slices.Contains(badgeIcons, p.Icon) {
			return nil, failField(400, "Choose an icon.", "icon")
		}
		return p, nil
	}
	if p.Stock, err = wholeNumber(in["stock"], 0, 100_000, "The stock has to be a whole number.", "stock"); err != nil {
		return nil, err
	}
	if p.Image != "" && !uploaded.MatchString(p.Image) {
		return nil, failField(400, "Upload the picture again.", "image")
	}
	for size := range strings.SplitSeq(in.text("sizes", 200), ",") {
		if size = cut(trim(size), 20); size != "" && !slices.Contains(p.Sizes, size) {
			p.Sizes = append(p.Sizes, size)
		}
	}
	return p, nil
}

func (s *Server) createProduct(r *request) error {
	p, err := readProduct(r.body)
	if err != nil {
		return err
	}
	p.ID, p.CreatedAt = newID(), time.Now()
	if _, err := s.db.products.InsertOne(r.Context(), p); err != nil {
		return err
	}
	return r.json(201, object{"id": p.ID})
}

func (s *Server) updateProduct(r *request) error {
	p, err := readProduct(r.body)
	if err != nil {
		return err
	}
	// A badge stays a badge, and a product a product
	same := bson.M{"_id": r.id, "kind": "badge"}
	if p.Kind == "" {
		same["kind"] = bson.M{"$ne": "badge"}
	}
	done, err := s.db.products.UpdateOne(r.Context(), same, bson.M{"$set": bson.M{
		"name": p.Name, "details": p.Details, "image": p.Image, "price": p.Price, "stock": p.Stock, "sizes": p.Sizes, "active": p.Active,
		"for": p.For, "icon": p.Icon}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(404, noProduct)
	}
	return r.json(200, object{"id": r.id})
}

func (s *Server) deleteProduct(r *request) error {
	if _, err := s.db.products.DeleteOne(r.Context(), bson.M{"_id": r.id}); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

// updateOrder changes the status. Cancelling gives the coins and the piece back, and is final.
func (s *Server) updateOrder(r *request) error {
	status := str(r.body["status"])
	if !slices.Contains(orderStatuses, status) {
		return fail(400, "That status is not valid.")
	}
	err := s.db.transaction(r.Context(), func(ctx context.Context) error {
		var o order
		err := s.db.orders.FindOneAndUpdate(ctx, bson.M{"_id": r.id, "status": bson.M{"$ne": "cancelled"}},
			bson.M{"$set": bson.M{"status": status, "note": r.body.text("note", 200)}}).Decode(&o)
		if errors.Is(err, mongo.ErrNoDocuments) {
			return fail(409, "This order is cancelled or no longer exists.")
		}
		if err != nil || status != "cancelled" {
			return err
		}
		if _, err := s.db.products.UpdateOne(ctx, bson.M{"_id": o.ProductID}, bson.M{"$inc": bson.M{"stock": 1}}); err != nil {
			return err
		}
		return s.db.moveCoins(ctx, coinEntry{ID: "refund:" + o.ID, MemberID: o.MemberID, Amount: o.Price, Reason: "Order cancelled: " + o.Product}, 0)
	})
	if err != nil {
		return err
	}
	return r.json(200, object{"status": status})
}

// leaveShop is for someone who deletes their account.
func (s *Server) leaveShop(ctx context.Context, m *member) error {
	n, err := s.db.orders.CountDocuments(ctx, bson.M{"memberId": m.ID, "status": bson.M{"$in": bson.A{"placed", "shipped"}}})
	if err == nil && n > 0 {
		return fail(409, "You have an order on its way. Delete your account after it has arrived, or write to us to cancel it.")
	}
	return err
}
