package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"log"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
	"golang.org/x/crypto/scrypt"
)

// Accounts for visitors: sign-up, sign-in, their profile and their own registrations.
// Email addresses are not verified, because the site cannot send email yet. So an address alone
// never gives access to anything: a registration made while signed out is added with its code.

const (
	memberCookie   = "sf_user"
	memberSeconds  = 30 * 24 * 60 * 60
	minMemberPass  = 8
	maxMemberPass  = 200
	maxAvatarBytes = 200 * 1024
)

type member struct {
	ID       string   `bson:"_id"`
	Handle   string   `bson:"handle"`
	Email    string   `bson:"email"`
	Password string   `bson:"password"` // "" for someone who only uses Google
	GoogleID string   `bson:"googleId,omitempty"`
	Name     string   `bson:"name"`
	Bio      string   `bson:"bio"`
	Stack    []string `bson:"stack"`
	Link     string   `bson:"link"`
	Avatar   string   `bson:"avatar"`
	Blocked  bool     `bson:"blocked"`
	Founder  bool     `bson:"founder,omitempty"` // gold tick, and new members follow them; only set in the database
	City     string   `bson:"city"` // only what they chose to show
	Country  string   `bson:"country"`
	// Whether everyone can see which events they attended
	ShowEvents bool       `bson:"showEvents"`
	Coins      int        `bson:"coins"`  // to spend
	Earned     int        `bson:"earned"` // ever, for the rank
	SeenAt     *time.Time `bson:"seenAt"` // last time a page of theirs was open
	CreatedAt  time.Time  `bson:"createdAt"`

	Role       string   `bson:"role"` // one of roles, or "" for members from before it was asked
	Headline   string   `bson:"headline"`
	Cover      string   `bson:"cover"`
	Experience []entry  `bson:"experience"`
	Education  []entry  `bson:"education"`
	Badges     []badge  `bson:"badges"`
	Interests  []string `bson:"interests"` // only for suggestions, not on the profile
	Badge          string        `bson:"badge"` // the id of the one next to their name
	GitHub         string        `bson:"github,omitempty"`
	GitHubDays     []activeDay   `bson:"githubDays,omitempty"`
	GitHubTotal    int           `bson:"githubTotal,omitempty"`
	GitHubCommit   *githubCommit `bson:"githubCommit,omitempty"`
	GitHubSyncedAt *time.Time    `bson:"githubSyncedAt,omitempty"`
}

// memberCard is what everyone can see next to a post.
type memberCard struct {
	Handle   string `json:"handle"`
	Name     string `json:"name"`
	Avatar   string `json:"avatar"`
	Badge    *badge `json:"badge,omitempty"`
	Founder  bool   `json:"founder,omitempty"`
	Official string `json:"official,omitempty"` // "org" (@stackfolk) or "team" (affiliated core team)
}

func (m *member) card() memberCard {
	return memberCard{m.Handle, m.Name, m.Avatar, m.wornBadge(), m.Founder, officialTier(m.Handle)}
}

// ownProfile is what the account's owner gets.
type ownProfile struct {
	memberCard
	Email string   `json:"email"`
	Bio   string   `json:"bio"`
	Stack []string `json:"stack"`
	Link  string   `json:"link"`

	ShowEvents bool   `json:"showEvents"`
	City       string `json:"city"`
	Country    string `json:"country"`

	Role       string  `json:"role"`
	Headline   string  `json:"headline"`
	Cover      string  `json:"cover"`
	Experience []entry `json:"experience"`
	Education  []entry `json:"education"`

	HasPassword bool        `json:"hasPassword"`
	Interests   []string    `json:"interests"`
	GitHub      *githubInfo `json:"github,omitempty"`
}

func (m *member) own() ownProfile {
	var gh *githubInfo
	if m.GitHub != "" {
		gh = &githubInfo{
			Username:           m.GitHub,
			SyncedAt:           iso(m.GitHubSyncedAt),
			CommitDays:         len(m.GitHubDays),
			TotalContributions: m.GitHubTotal,
			LatestCommit:       m.GitHubCommit,
		}
	}
	return ownProfile{m.card(), m.Email, m.Bio, m.Stack, m.Link, m.ShowEvents, m.City, m.Country,
		m.Role, m.Headline, m.Cover, filled(m.Experience), filled(m.Education), m.Password != "", filled(m.Interests), gh}
}

/* ── Passwords and sessions ── */

func hashPassword(password string, salt []byte) (string, error) {
	key, err := scrypt.Key([]byte(password), salt, 1<<15, 8, 1, 32)
	enc := base64.RawStdEncoding.EncodeToString
	return "scrypt$" + enc(salt) + "$" + enc(key), err
}

func newPassword(password string) (string, error) {
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)
	return hashPassword(password, salt)
}

func passwordMatches(password, stored string) bool {
	parts := strings.Split(stored, "$")
	if len(parts) != 3 {
		// Do the same work for an unknown address, so the time taken does not give away who has an account
		_, _ = hashPassword(password, make([]byte, 16))
		return false
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[1])
	if err != nil {
		return false
	}
	hashed, err := hashPassword(password, salt)
	return err == nil && same(hashed, stored)
}

func checkPassword(in input, key string) (string, error) {
	password, _ := in[key].(string)
	if n := length(password); n < minMemberPass || n > maxMemberPass {
		return "", failField(400, fmt.Sprintf("Use a password of at least %d characters.", minMemberPass), key)
	}
	return password, nil
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

func (s *Server) startSession(r *request, m *member) error {
	raw := make([]byte, 32)
	_, _ = rand.Read(raw)
	token := base64.RawURLEncoding.EncodeToString(raw)
	// Only the hash is stored, so a copy of the database cannot be used to sign in
	_, err := s.db.sessions.InsertOne(r.Context(), bson.M{
		"_id": hashToken(token), "memberId": m.ID, "expiresAt": time.Now().Add(memberSeconds * time.Second),
	})
	if err != nil {
		return err
	}
	r.w.Header().Set("Set-Cookie", s.cookie(r.Request, memberCookie, token, memberSeconds))
	return nil
}

// viewer is the signed-in member, or nil.
func (s *Server) viewer(r *http.Request) (*member, error) {
	c, err := r.Cookie(memberCookie)
	if err != nil || c.Value == "" {
		return nil, nil
	}
	var session struct {
		MemberID string `bson:"memberId"`
	}
	err = s.db.sessions.FindOne(r.Context(), bson.M{"_id": hashToken(c.Value), "expiresAt": bson.M{"$gt": time.Now()}}).Decode(&session)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var m member
	err = s.db.members.FindOne(r.Context(), bson.M{"_id": session.MemberID, "blocked": false}).Decode(&m)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil
	}
	return &m, err
}

func (s *Server) requireMember(r *http.Request) (*member, error) {
	m, err := s.viewer(r)
	if err == nil && m == nil {
		err = fail(401, "Please sign in first.")
	}
	return m, err
}

/* ── Sign-up and sign-in ── */

var (
	handleShape = regexp.MustCompile(`^[a-z0-9_]{3,20}$`)
	reserved    = []string{"admin", "administrator", "stackfolk", "support", "moderator", "mod", "official", "help", "team", "root", "system", "security"}
	reservedFor = map[string]struct {
		emails  []string
		handles []string
	}{
		"akshit":        {emails: []string{"akshittiwari29@gmail.com"}, handles: []string{"akshit", "akshittiwari", "akshittiwarii"}},
		"akshittiwari":  {emails: []string{"akshittiwari29@gmail.com"}, handles: []string{"akshit", "akshittiwari", "akshittiwarii"}},
		"akshittiwarii": {emails: []string{"akshittiwari29@gmail.com"}, handles: []string{"akshit", "akshittiwari", "akshittiwarii"}},
	}
)

func readHandle(in input) (string, error) {
	return readHandleFor(in, "", "", false)
}

func readHandleFor(in input, email, currentHandle string, isFounder bool) (string, error) {
	handle := strings.ToLower(strings.TrimPrefix(trim(str(in["handle"])), "@"))
	if !handleShape.MatchString(handle) {
		return "", failField(400, "A username has 3 to 20 letters, numbers or underscores.", "handle")
	}
	if slices.Contains(reserved, handle) {
		return "", failField(409, "That username is taken.", "handle")
	}
	if rule, restricted := reservedFor[handle]; restricted && !isFounder {
		em := strings.ToLower(trim(email))
		cur := strings.ToLower(strings.TrimPrefix(trim(currentHandle), "@"))
		if !slices.Contains(rule.emails, em) && !slices.Contains(rule.handles, cur) {
			return "", failField(409, "That username is reserved.", "handle")
		}
	}
	return handle, nil
}

func readName(in input) (string, error) {
	name := in.text("name", 200)
	if n := length(name); n < 2 || n > 60 {
		return "", failField(400, "Please enter your name (2 to 60 characters).", "name")
	}
	return name, nil
}

func alreadyTaken(err error) error {
	if !mongo.IsDuplicateKeyError(err) {
		return err
	}
	if strings.Contains(err.Error(), "handle_1") {
		return failField(409, "That username is taken.", "handle")
	}
	return failField(409, "There is already an account with this email. Sign in instead.", "email")
}

func (s *Server) signUp(r *request) error {
	if r.body.truthy("website") {
		return fail(400, "We could not save that. Please try again.")
	}
	email, err := readEmail(r.body)
	if err != nil {
		return err
	}
	password, err := checkPassword(r.body, "password")
	if err != nil {
		return err
	}
	return s.createMember(r, &member{Email: email}, password, "")
}

// createMember reads the rest of the sign-up form and opens the account. No password means they use Google,
// and photo is the address of their picture there, if they want to use it.
func (s *Server) createMember(r *request, m *member, password, photo string) error {
	m.ID, m.Stack, m.CreatedAt = newID(), []string{}, time.Now()
	var err error
	if m.Name, err = readName(r.body); err != nil {
		return err
	}
	if m.Handle, err = readHandleFor(r.body, m.Email, "", false); err != nil {
		return err
	}
	if err := m.readCareer(r.body); err != nil {
		return err
	}
	if m.City, m.Country, err = readPlace(r.body); err != nil {
		return err
	}
	if m.Interests, err = readInterests(r.body); err != nil {
		return err
	}
	if _, err := s.rateLimit(r.Context(), "signup:"+s.clientIP(r.Request), 60, 60, "Too many sign-ups from this network. Please try again in an hour."); err != nil {
		return err
	}
	if password != "" {
		if m.Password, err = newPassword(password); err != nil {
			return err
		}
	}
	if _, err := s.db.members.InsertOne(r.Context(), m); err != nil {
		return alreadyTaken(err)
	}
	s.firstFollows(r.Context(), m)
	if photo != "" {
		s.copyPhoto(r.Context(), m, photo)
	}
	if err := s.startSession(r, m); err != nil {
		return err
	}
	return r.json(201, object{"user": m.own()})
}

// firstFollows makes a new member follow Stackfolk and its founder, so their feed does not start empty.
// The founder is not notified each time. An account is fine without this, so a failure is only logged.
func (s *Server) firstFollows(ctx context.Context, m *member) {
	list := []follow{{m.ID + ":" + officialID, m.ID, officialID}}
	founders, err := find[member](ctx, s.db.members, bson.M{"founder": true, "blocked": false})
	for _, f := range founders {
		list = append(list, follow{m.ID + ":" + f.ID, m.ID, f.ID})
	}
	if err == nil {
		_, err = s.db.follows.InsertMany(ctx, list)
	}
	if err != nil {
		log.Printf("first follows of %s: %v", m.ID, err)
	}
}

const slowDown = "Too many attempts. Wait 15 minutes and try again."

func (s *Server) signIn(r *request) error {
	m, err := s.checkSignIn(r, strings.ToLower(trim(str(r.body["email"]))))
	if err != nil {
		return err
	}
	return s.welcome(r, m)
}

// checkSignIn finds the member with this address, if the password in the request is right.
func (s *Server) checkSignIn(r *request, email string) (*member, error) {
	if _, err := s.rateLimit(r.Context(), "signin-ip:"+s.clientIP(r.Request), 100, 15, slowDown); err != nil {
		return nil, err
	}
	attempts, err := s.rateLimit(r.Context(), "signin:"+s.clientIP(r.Request)+":"+email, 8, 15, slowDown)
	if err != nil {
		return nil, err
	}
	var m member
	err = s.db.members.FindOne(r.Context(), bson.M{"email": email}).Decode(&m)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return nil, err
	}
	if !passwordMatches(cut(str(r.body["password"]), maxMemberPass), m.Password) {
		return nil, fail(401, "The email or password is not right.")
	}
	if m.Blocked {
		return nil, fail(403, blockedMessage)
	}
	_, err = s.db.rateHits.DeleteMany(r.Context(), bson.M{"key": attempts})
	return &m, err
}

const blockedMessage = "This account has been blocked by the Stackfolk team."

func (s *Server) welcome(r *request, m *member) error {
	if m.Blocked {
		return fail(403, blockedMessage)
	}
	if err := s.startSession(r, m); err != nil {
		return err
	}
	return r.json(200, object{"user": m.own()})
}

func (s *Server) signOut(r *request) error {
	if c, err := r.Cookie(memberCookie); err == nil {
		if _, err := s.db.sessions.DeleteOne(r.Context(), bson.M{"_id": hashToken(c.Value)}); err != nil {
			return err
		}
	}
	r.w.Header().Set("Set-Cookie", s.cookie(r.Request, memberCookie, "", 0))
	return r.json(200, object{"ok": true})
}

func (s *Server) me(r *request) error {
	m, err := s.viewer(r.Request)
	if err != nil {
		return err
	}
	if m == nil {
		return r.json(200, object{"user": nil, "unread": 0, "messages": 0})
	}
	if now := time.Now(); m.SeenAt == nil || now.Sub(*m.SeenAt) > 45*time.Second {
		if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"seenAt": now}}); err != nil {
			return err
		}
	}
	// Sliding 30-day session renewal so active builders never get signed out
	if c, err := r.Cookie(memberCookie); err == nil && c.Value != "" {
		now := time.Now()
		var sess struct {
			ExpiresAt time.Time `bson:"expiresAt"`
		}
		if err := s.db.sessions.FindOne(r.Context(), bson.M{"_id": hashToken(c.Value)}).Decode(&sess); err == nil {
			if time.Until(sess.ExpiresAt) < 15*24*time.Hour {
				next := now.Add(memberSeconds * time.Second)
				_, _ = s.db.sessions.UpdateOne(r.Context(), bson.M{"_id": hashToken(c.Value)}, bson.M{"$set": bson.M{"expiresAt": next}})
				r.w.Header().Set("Set-Cookie", s.cookie(r.Request, memberCookie, c.Value, memberSeconds))
			}
		}
	}
	unread, err := s.db.notifications.CountDocuments(r.Context(), bson.M{"memberId": m.ID, "read": false})
	if err != nil {
		return err
	}
	messages, err := s.db.messages.CountDocuments(r.Context(), bson.M{"to": m.ID, "read": false})
	if err != nil {
		return err
	}
	return r.json(200, object{"user": m.own(), "unread": unread, "messages": messages})
}

/* ── Profile ── */

func (s *Server) updateProfile(r *request, m *member) error {
	name, err := readName(r.body)
	if err != nil {
		return err
	}
	handle, err := readHandleFor(r.body, m.Email, m.Handle, m.Founder)
	if err != nil {
		return err
	}
	link, err := readLink(r.body, "link")
	if err != nil {
		return err
	}
	if _, sent := r.body["country"]; sent {
		if m.City, m.Country, err = readPlace(r.body); err != nil {
			return err
		}
	}
	if _, sent := r.body["role"]; sent {
		if m.Role = str(r.body["role"]); m.Role != "" && !slices.Contains(roles, m.Role) {
			return failField(400, "Choose what describes you best.", "role")
		}
	}
	if _, sent := r.body["headline"]; sent {
		m.Headline = r.body.text("headline", 180)
	}
	for key, list := range map[string]*[]entry{"experience": &m.Experience, "education": &m.Education} {
		if _, sent := r.body[key]; sent {
			if *list, err = readEntries(r.body, key); err != nil {
				return err
			}
		}
	}
	if _, sent := r.body["interests"]; sent {
		if m.Interests, err = readInterests(r.body); err != nil {
			return err
		}
	}
	stack := []string{}
	list, _ := r.body["stack"].([]any)
	for _, v := range list {
		if t := cut(trim(str(v)), 24); t != "" && len(stack) < 12 && !slices.Contains(stack, t) {
			stack = append(stack, t)
		}
	}
	m.Name, m.Handle, m.Link, m.Stack, m.Bio = name, handle, link, stack, r.body.text("bio", 1000)
	m.ShowEvents = r.body.truthy("showEvents")
	_, err = s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{
		"name": m.Name, "handle": m.Handle, "link": m.Link, "stack": m.Stack, "bio": m.Bio, "showEvents": m.ShowEvents,
		"city": m.City, "country": m.Country,
		"role": m.Role, "headline": m.Headline, "experience": filled(m.Experience), "education": filled(m.Education), "interests": filled(m.Interests),
	}})
	if err != nil {
		return alreadyTaken(err)
	}
	return r.json(200, object{"user": m.own()})
}

func (s *Server) updateAvatar(r *request, m *member) error {
	return s.updatePicture(r, m, "avatar", &m.Avatar, maxAvatarBytes)
}

func (s *Server) updateCover(r *request, m *member) error {
	return s.updatePicture(r, m, "cover", &m.Cover, maxCoverBytes)
}

// updatePicture stores the picture and removes the one before it. No data means no picture.
func (s *Server) updatePicture(r *request, m *member, key string, now *string, maxBytes int) error {
	next := ""
	if r.body.truthy("data") {
		if _, err := s.rateLimit(r.Context(), key+":"+m.ID, 20, 60, "That is a lot of pictures. Please try again later."); err != nil {
			return err
		}
		if len(str(r.body["data"])) > maxBytes*4/3+4 {
			return failField(413, "That picture is too large.", "image")
		}
		var err error
		if next, err = s.saveImage(r.Context(), r.body); err != nil {
			return err
		}
	}
	if _, err := s.db.members.UpdateOne(r.Context(), bson.M{"_id": m.ID}, bson.M{"$set": bson.M{key: next}}); err != nil {
		return err
	}
	if err := s.deleteImage(r.Context(), *now); err != nil {
		return err
	}
	*now = next
	return r.json(200, object{"user": m.own()})
}

func (s *Server) deleteImage(ctx context.Context, address string) error {
	id, ok := strings.CutPrefix(address, "/api/images/")
	if !ok {
		return nil
	}
	_, err := s.db.images.DeleteOne(ctx, bson.M{"_id": id})
	return err
}

// confirmPassword is asked before changes that could lock the owner out. Google confirms it for members without one.
func (s *Server) confirmPassword(r *request, m *member) error {
	attempts, err := s.rateLimit(r.Context(), "confirm:"+m.ID, 8, 15, slowDown)
	if err != nil {
		return err
	}
	if m.Password == "" && m.GoogleID != "" {
		return s.confirmGoogle(r, m)
	}
	if !passwordMatches(cut(str(r.body["password"]), maxMemberPass), m.Password) {
		return failField(403, "Your current password is not right.", "password")
	}
	_, err = s.db.rateHits.DeleteMany(r.Context(), bson.M{"key": attempts})
	return err
}

func (s *Server) setPassword(ctx context.Context, id, password string) error {
	hashed, err := newPassword(password)
	if err != nil {
		return err
	}
	if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": bson.M{"password": hashed}}); err != nil {
		return err
	}
	// Signs out every device
	_, err = s.db.sessions.DeleteMany(ctx, bson.M{"memberId": id})
	return err
}

func (s *Server) changePassword(r *request, m *member) error {
	next, err := checkPassword(r.body, "next")
	if err != nil {
		return err
	}
	if err := s.confirmPassword(r, m); err != nil {
		return err
	}
	if err := s.setPassword(r.Context(), m.ID, next); err != nil {
		return err
	}
	if err := s.startSession(r, m); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

// deleteAccount removes the member and everything they posted. Event registrations stay with the event.
func (s *Server) deleteAccount(r *request, m *member) error {
	if err := s.confirmPassword(r, m); err != nil {
		return err
	}
	ctx := r.Context()
	if err := s.leaveShop(ctx, m); err != nil {
		return err
	}
	if err := s.closeCommunities(ctx, m); err != nil {
		return err
	}
	posts, err := find[post](ctx, s.db.posts, bson.M{"authorId": m.ID})
	if err != nil {
		return err
	}
	for i := range posts {
		if err := s.removePost(ctx, &posts[i]); err != nil {
			return err
		}
	}
	liked, err := find[like](ctx, s.db.likes, bson.M{"memberId": m.ID})
	if err != nil {
		return err
	}
	ids := make([]string, len(liked))
	for i, l := range liked {
		ids[i] = l.PostID
	}
	if _, err := s.db.posts.UpdateMany(ctx, bson.M{"_id": bson.M{"$in": ids}}, bson.M{"$inc": bson.M{"likes": -1}}); err != nil {
		return err
	}
	// Every photo in their conversations, and their own in communities
	chats, err := find[chat](ctx, s.db.chats, bson.M{"members": m.ID})
	if err != nil {
		return err
	}
	scopes := make([]string, len(chats))
	for i := range chats {
		scopes[i] = chats[i].ID
	}
	if _, err := s.db.images.DeleteMany(ctx, bson.M{"scope": bson.M{"$in": scopes}}); err != nil {
		return err
	}
	if _, err := s.db.images.DeleteMany(ctx, bson.M{"ownerId": m.ID, "scope": bson.M{"$gt": ""}}); err != nil {
		return err
	}
	if err := s.eraseRoomActivity(ctx, m.ID); err != nil {
		return err
	}
	either := func(a, b string) bson.M { return bson.M{"$or": bson.A{bson.M{a: m.ID}, bson.M{b: m.ID}}} }
	for _, d := range []struct {
		in     *mongo.Collection
		filter bson.M
	}{
		{s.db.likes, bson.M{"memberId": m.ID}},
		{s.db.follows, either("from", "to")},
		{s.db.blocks, either("from", "to")},
		{s.db.messages, either("from", "to")},
		{s.db.chats, bson.M{"members": m.ID}},
		{s.db.calls, either("from", "to")},
		{s.db.messageReports, either("memberId", "aboutId")},
		{s.db.notifications, either("memberId", "actorId")},
		{s.db.reports, bson.M{"memberId": m.ID}},
		{s.db.sessions, bson.M{"memberId": m.ID}},
		{s.db.joined, bson.M{"memberId": m.ID}},
		{s.db.vouchers, bson.M{"memberId": m.ID}},
		{s.db.coins, bson.M{"memberId": m.ID}},
		{s.db.orders, bson.M{"memberId": m.ID}},
	} {
		if _, err := d.in.DeleteMany(ctx, d.filter); err != nil {
			return err
		}
	}
	if _, err := s.db.registrations.UpdateMany(ctx, bson.M{"memberId": m.ID}, bson.M{"$unset": bson.M{"memberId": ""}}); err != nil {
		return err
	}
	for _, picture := range []string{m.Avatar, m.Cover} {
		if err := s.deleteImage(ctx, picture); err != nil {
			return err
		}
	}
	if _, err := s.db.members.DeleteOne(ctx, bson.M{"_id": m.ID}); err != nil {
		return err
	}
	r.w.Header().Set("Set-Cookie", s.cookie(r.Request, memberCookie, "", 0))
	return r.json(200, object{"ok": true})
}

/* ── Their registrations ── */

type ownRegistration struct {
	ID        string  `json:"id"`
	Code      string  `json:"code"`
	Status    string  `json:"status"`
	CheckedIn bool    `json:"checkedIn"`
	Event     string  `json:"event"`
	Slug      string  `json:"slug"`
	Page      string  `json:"page"`
	Date      string  `json:"date"`
	Place     string  `json:"place"`
	City      string  `json:"city"`
	Country   string  `json:"country"`
	Host      string  `json:"host"`
	EndsAt    *string `json:"endsAt"`
	DateTba   bool    `json:"dateTba"`
	Over      bool    `json:"over"`

	OnlineRound bool     `json:"onlineRound"`
	Selected    bool     `json:"selected"`
	Project     *project `json:"project"`
}

func (s *Server) ownRegistrations(r *request, m *member) error {
	list, err := s.registrationsOf(r.Context(), m.ID)
	if err != nil {
		return err
	}
	return r.json(200, object{"registrations": list})
}

func (s *Server) registrationsOf(ctx context.Context, memberID string) ([]ownRegistration, error) {
	list, err := find[registration](ctx, s.db.registrations, bson.M{"memberId": memberID},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(200))
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].EventID
	}
	events, err := find[event](ctx, s.db.events, bson.M{"_id": bson.M{"$in": ids}})
	if err != nil {
		return nil, err
	}
	out := []ownRegistration{}
	for _, reg := range list {
		i := slices.IndexFunc(events, func(e event) bool { return e.ID == reg.EventID })
		if i < 0 {
			continue
		}
		e := events[i].shape()
		page := e.Page
		if page == "" && events[i].visible() {
			page = "/events/" + e.Slug
		}
		out = append(out, ownRegistration{reg.ID, reg.Code, reg.Status, reg.CheckedInAt != nil, e.Title, e.Slug, page,
			e.Date, e.Place, e.City, e.Country, e.Host, e.EndsAt, e.DateTba, events[i].ended(), e.OnlineRound, reg.Selected, reg.Project})
	}
	return out, nil
}

// claimRegistration adds one that was made while signed out. The code and the address together prove whose it is.
func (s *Server) claimRegistration(r *request, m *member) error {
	if _, err := s.rateLimit(r.Context(), "claim:"+m.ID, 10, 15, "Too many attempts. Wait 15 minutes and try again."); err != nil {
		return err
	}
	email, err := readEmail(r.body)
	if err != nil {
		return err
	}
	var reg registration
	err = s.db.registrations.FindOneAndUpdate(r.Context(), bson.M{
		"code": strings.ToUpper(r.body.text("code", 20)), "email": email,
		"memberId": bson.M{"$in": bson.A{nil, m.ID}},
	}, bson.M{"$set": bson.M{"memberId": m.ID}}).Decode(&reg)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return failField(404, "We found no registration with this code and email.", "code")
	}
	if err != nil {
		return err
	}
	if _, err := s.db.settleCoins(r.Context(), reg.ID); err != nil {
		return err
	}
	return r.json(200, object{"ok": true})
}

func (s *Server) cancelRegistration(r *request, m *member) error {
	done, err := s.db.registrations.UpdateOne(r.Context(), bson.M{
		"_id": r.id, "memberId": m.ID, "checkedInAt": nil, "status": bson.M{"$in": holdsSeat},
	}, bson.M{"$set": bson.M{"status": "cancelled"}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(409, "This registration can no longer be cancelled.")
	}
	return r.json(200, object{"ok": true})
}

// viewerID is the signed-in member's id, or "".
func (s *Server) viewerID(r *http.Request) (string, error) {
	m, err := s.viewer(r)
	if err != nil || m == nil {
		return "", err
	}
	return m.ID, nil
}
