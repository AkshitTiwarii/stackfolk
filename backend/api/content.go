package api

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

// Parts of the site that are edited in the dashboard: partners, questions, links and so on.
// A part that was never saved is not in the database, and the site shows the built-in one from src/data.

type kind int

const (
	plain    kind = iota // text, up to max characters
	flag                 // yes or no
	lines                // a list of short texts
	webLink              // starts with https:// or http://
	sitePath             // a page on this site, such as /events#past-events
	picture              // a picture on this site or at an https address
	mail                 // an email address
	day                  // a date such as 2027-01-31
)

type field struct {
	name     string
	label    string // used in messages
	kind     kind
	max      int
	required bool
	options  []string
}

// sections lists what can be edited. The forms are in src/admin/sections.js; keep the names the same.
var sections = map[string][]field{
	"community": {
		{name: "name", label: "name", max: 80, required: true},
		{name: "category", label: "type", max: 60},
		{name: "logo", label: "logo", kind: picture},
		{name: "tall", kind: flag},
		{name: "slug", label: "card link", max: 80},
		{name: "cardTitle", label: "card title", max: 120},
		{name: "cardCountry", label: "country", max: 60},
		{name: "cardMark", label: "card logo", kind: picture},
	},
	"tech":      partnerFields,
	"ecosystem": partnerFields,
	"sponsors": {
		{name: "name", label: "name", max: 80, required: true},
		{name: "logo", label: "logo", kind: picture, required: true},
	},
	"faqs": {
		{name: "q", label: "question", max: 200, required: true},
		{name: "a", label: "answer", max: 1500, required: true},
	},
	"services": {
		{name: "id", max: 80},
		{name: "icon", options: []string{"hackathons", "tech-events", "dinners", "workshops", "community", "partnerships"}},
		{name: "title", label: "name", max: 60, required: true},
		{name: "kind", label: "short label", max: 60},
		{name: "text", label: "description", max: 400, required: true},
		{name: "points", kind: lines, max: 80},
		{name: "exampleLabel", label: "example text", max: 60},
		{name: "exampleLink", label: "example page", kind: sitePath},
	},
	"photos": {
		{name: "src", label: "photo", kind: picture, required: true},
		{name: "title", label: "caption", max: 60, required: true},
		{name: "alt", label: "description", max: 240},
	},
	"jobs": {
		{name: "id", max: 80},
		{name: "title", label: "job title", max: 120, required: true},
		{name: "company", label: "company", max: 80, required: true},
		{name: "location", label: "location", max: 120},
		{name: "url", label: "apply link", kind: webLink, required: true},
		{name: "level", options: []string{"entry", "intern", "mid", "senior"}},
		{name: "category", options: []string{"engineering", "data", "design", "product", "security", "gtm", "ops"}},
		{name: "india", kind: flag},
		{name: "remote", kind: flag},
		{name: "date", label: "date", kind: day},
	},
	// Always exactly one item
	"settings": {
		{name: "email", label: "contact email", kind: mail, required: true},
		{name: "discord", label: "Discord link", kind: webLink, required: true},
		{name: "instagram", label: "Instagram link", kind: webLink},
		{name: "linkedin", label: "LinkedIn link", kind: webLink},
		{name: "x", label: "X link", kind: webLink},
		{name: "github", label: "GitHub link", kind: webLink},
		{name: "luma", label: "Luma link", kind: webLink},
	},
}

var partnerFields = []field{
	{name: "name", label: "name", max: 80, required: true},
	{name: "category", label: "type", max: 60},
	{name: "logo", label: "logo", kind: picture},
}

const maxItems = 300

var pathShape = regexp.MustCompile(`^/([\w\-][\w\-/]*)?(#[\w\-]+)?$`)

type section struct {
	ID        string    `bson:"_id" json:"-"`
	Items     []bson.M  `bson:"items" json:"items"`
	Version   int       `bson:"version" json:"version"`
	UpdatedAt time.Time `bson:"updatedAt" json:"-"`
}

// read checks one value. A problem comes back as the end of a sentence: "is missing the name".
func (f field) read(in input) (value any, problem string) {
	switch f.kind {
	case flag:
		return in.truthy(f.name), ""
	case lines:
		out := []string{}
		list, _ := in[f.name].([]any)
		for _, v := range list {
			if s := cut(trim(str(v)), f.max); s != "" && len(out) < 12 {
				out = append(out, s)
			}
		}
		return out, ""
	}
	if f.options != nil {
		return oneOf(str(in[f.name]), f.options, f.options[0]), ""
	}

	limit := f.max
	if limit == 0 {
		limit = 500
	}
	s := in.text(f.name, limit)
	if s == "" {
		if f.required {
			return nil, "is missing the " + f.label
		}
		return s, ""
	}
	ok, hint := true, ""
	switch f.kind {
	case webLink:
		ok, hint = linkShape.MatchString(s), "has to start with https://"
	case sitePath:
		ok, hint = pathShape.MatchString(s), "has to be a page on this site, such as /events"
	case picture:
		if !localPath.MatchString(s) {
			_, err := httpsURL(s, "", "")
			ok, hint = err == nil, "has to start with https://"
		}
	case mail:
		ok, hint = emailShape.MatchString(s), "is not a valid email address"
	case day:
		_, err := time.Parse(time.DateOnly, s)
		ok, hint = err == nil, "is not a valid date"
	}
	if !ok {
		return nil, fmt.Sprintf("has a problem: the %s %s", f.label, hint)
	}
	return s, ""
}

func (s *Server) listContent(ctx context.Context) (map[string]section, error) {
	list, err := find[section](ctx, s.db.content, bson.M{})
	out := map[string]section{}
	for _, c := range list {
		if _, known := sections[c.ID]; known {
			out[c.ID] = c
		}
	}
	return out, err
}

func (s *Server) publicContent(ctx context.Context) (map[string][]bson.M, error) {
	all, err := s.listContent(ctx)
	out := map[string][]bson.M{}
	for id, c := range all {
		out[id] = c.Items
	}
	return out, err
}

func (s *Server) saveContent(ctx context.Context, id string, in input) (*section, error) {
	fields, known := sections[id]
	if !known {
		return nil, fail(404, "There is nothing at this address.")
	}
	raw, ok := in["items"].([]any)
	if !ok {
		return nil, fail(400, "That request could not be read.")
	}
	if len(raw) > maxItems {
		return nil, fail(400, fmt.Sprintf("That is too many. The limit is %d.", maxItems))
	}
	if id == "settings" && len(raw) != 1 {
		return nil, fail(400, "That request could not be read.")
	}
	next := section{ID: id, Items: make([]bson.M, len(raw)), UpdatedAt: time.Now()}
	for i, v := range raw {
		item, _ := v.(map[string]any)
		next.Items[i] = bson.M{}
		for _, f := range fields {
			value, problem := f.read(item)
			if problem != "" {
				// The dashboard opens the item this points at
				return nil, failField(400, fmt.Sprintf("Number %d %s.", i+1, problem), fmt.Sprintf("%d.%s", i, f.name))
			}
			next.Items[i][f.name] = value
		}
	}

	// The version stops two people from undoing each other's changes without noticing.
	version, _ := number(in["version"])
	next.Version = int(version) + 1
	stale := fail(409, "Someone else changed this while you were editing. Reload the page to see their version.")
	if next.Version == 1 {
		_, err := s.db.content.InsertOne(ctx, next)
		if mongo.IsDuplicateKeyError(err) {
			return nil, stale
		}
		return &next, err
	}
	err := s.db.content.FindOneAndReplace(ctx, bson.M{"_id": id, "version": next.Version - 1}, next).Err()
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, stale
	}
	return &next, err
}

// sectionNames is for the address pattern.
func sectionNames() []string {
	var names []string
	for name := range sections {
		names = append(names, name)
	}
	slices.Sort(names)
	return names
}
