package api

import (
	"cmp"
	"context"
	"encoding/base64"
	"errors"
	"io"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// What members are into, and the people suggested to them because of it.

const maxInterests = 6

// The site knows the same ids, with their names (src/lib/interests.js).
var interests = []string{"web", "mobile", "ai", "data", "cloud", "security", "design", "hardware", "games", "opensource", "startups", "hackathons"}

func readInterests(in input) ([]string, error) {
	out := []string{}
	list, _ := in["interests"].([]any)
	for _, v := range list {
		if id := str(v); slices.Contains(interests, id) && !slices.Contains(out, id) {
			out = append(out, id)
		}
	}
	if len(out) > maxInterests {
		return nil, failField(400, "Choose at most six interests.", "interests")
	}
	return out, nil
}

// suggested is people with the same interests or from the same city, whom the member does not follow yet.
func (s *Server) suggested(r *request, m *member) error {
	ctx := r.Context()
	either := bson.A{}
	if len(m.Interests) > 0 {
		either = append(either, bson.M{"interests": bson.M{"$in": m.Interests}})
	}
	if m.City != "" {
		either = append(either, bson.M{"country": m.Country, "city": m.City})
	}
	if len(either) == 0 {
		return r.json(200, object{"people": []object{}})
	}
	not, err := s.blockedWith(ctx, m.ID)
	if err != nil {
		return err
	}
	follows, err := find[follow](ctx, s.db.follows, bson.M{"from": m.ID})
	if err != nil {
		return err
	}
	for _, f := range follows {
		not = append(not, f.To)
	}
	list, err := find[member](ctx, s.db.members, bson.M{"blocked": false, "_id": bson.M{"$nin": append(not, m.ID)}, "$or": either},
		options.Find().SetSort(bson.D{{Key: "seenAt", Value: -1}, {Key: "_id", Value: 1}}).SetLimit(100))
	if err != nil {
		return err
	}
	type match struct {
		memberCard
		Shared   []string `json:"shared"`
		SameCity bool     `json:"sameCity"`
	}
	people := make([]match, len(list))
	for i := range list {
		p := match{list[i].card(), []string{}, m.City != "" && list[i].City == m.City && list[i].Country == m.Country}
		for _, id := range m.Interests {
			if slices.Contains(list[i].Interests, id) {
				p.Shared = append(p.Shared, id)
			}
		}
		people[i] = p
	}
	score := func(p match) int {
		n := 2 * len(p.Shared)
		if p.SameCity {
			n += 3
		}
		return n
	}
	slices.SortStableFunc(people, func(a, b match) int { return cmp.Compare(score(b), score(a)) })
	return r.json(200, object{"people": people[:min(len(people), 5)]})
}

// googlePhotos is the only place a profile photo is copied from. A variable, so tests can use their own.
var googlePhotos = "https://lh3.googleusercontent.com/"

var photoClient = http.Client{
	Timeout:       5 * time.Second,
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

// copyPhoto stores someone's Google photo as their profile picture. An account is fine without one,
// so a failure is only logged.
func (s *Server) copyPhoto(ctx context.Context, m *member, address string) {
	if !strings.HasPrefix(address, googlePhotos) {
		return
	}
	err := func() error {
		// Google puts the size at the end of the address
		if at := strings.LastIndex(address, "=s"); at > 0 {
			address = address[:at] + "=s256-c"
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
		if err != nil {
			return err
		}
		res, err := photoClient.Do(req)
		if err != nil {
			return err
		}
		defer res.Body.Close()
		data, err := io.ReadAll(io.LimitReader(res.Body, maxAvatarBytes+1))
		if err != nil {
			return err
		}
		if res.StatusCode != http.StatusOK || len(data) > maxAvatarBytes {
			return errors.New("not usable: " + res.Status)
		}
		picture, err := s.saveImage(ctx, input{"data": base64.StdEncoding.EncodeToString(data)})
		if err != nil {
			return err
		}
		if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"avatar": picture}}); err != nil {
			return errors.Join(err, s.deleteImage(ctx, picture))
		}
		m.Avatar = picture
		return nil
	}()
	if err != nil {
		log.Print("[google] photo: ", err)
	}
}
