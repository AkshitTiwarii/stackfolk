package api

import (
	"strings"
	"testing"
	"time"
)

func TestFormatEventDate(t *testing.T) {
	for _, c := range []struct{ start, end, want string }{
		{"2026-12-26T10:00:00+05:30", "2026-12-26T14:30:00+05:30", "26 Dec 2026, 10 AM – 2:30 PM"},
		{"2026-09-13T00:00:00+05:30", "2026-09-13T23:59:59+05:30", "13 Sep 2026"},
		{"2027-01-01T00:00:00+05:30", "2027-01-07T23:59:59+05:30", "1 – 7 Jan 2027"},
		{"2027-01-30T00:00:00+05:30", "2027-02-02T23:59:59+05:30", "30 Jan – 2 Feb 2027"},
		{"2026-12-31T20:00:00+05:30", "2027-01-01T02:00:00+05:30", "31 Dec 2026 – 1 Jan 2027"},
		{"2026-12-26T12:00:00+05:30", "", "26 Dec 2026, 12 PM"},
		{"", "", ""},
	} {
		parse := func(s string) *time.Time {
			if s == "" {
				return nil
			}
			v, err := time.Parse(time.RFC3339, s)
			if err != nil {
				t.Fatal(err)
			}
			return &v
		}
		if got := formatEventDate(parse(c.start), parse(c.end), ist); got != c.want {
			t.Errorf("%s to %s: got %q, want %q", c.start, c.end, got, c.want)
		}
	}
}

func TestSlugify(t *testing.T) {
	for in, want := range map[string]string{"  Zero-Hack #1! ": "zero-hack-1", "ＡＩ Night": "ai-night", "हिंदी": ""} {
		if got := slugify(in); got != want {
			t.Errorf("%q: got %q, want %q", in, got, want)
		}
	}
}

func TestReadEmail(t *testing.T) {
	for in, ok := range map[string]bool{
		" A@Example.com ": true, "a@b": false, "a b@c.de": false, "a\u00a0b@c.de": false, "a@b.c,d@e.f": false, "": false,
	} {
		if _, err := readEmail(input{"email": in}); (err == nil) != ok {
			t.Errorf("%q: err = %v", in, err)
		}
	}
}

func TestCSVCell(t *testing.T) {
	for in, want := range map[string]string{`=1+1`: `"'=1+1"`, `say "hi"`: `"say ""hi"""`, "": `""`, "+91 98": `"'+91 98"`} {
		if got := cell(in); got != want {
			t.Errorf("%q: got %s, want %s", in, got, want)
		}
	}
}

func TestContentFields(t *testing.T) {
	for _, c := range []struct {
		kind kind
		in   string
		ok   bool
	}{
		{webLink, "https://discord.gg/x", true}, {webLink, "javascript:alert(1)", false}, {webLink, "/events", false},
		{sitePath, "/events#past-events", true}, {sitePath, "/", true}, {sitePath, "//evil.com", false}, {sitePath, "https://x.y", false},
		{picture, "/sponsors/hd/qng.jpg", true}, {picture, "https://x.y/a.png", true}, {picture, "//x.y/a.png", false}, {picture, "http://x.y/a.png", false},
		{mail, "a@b.co", true}, {mail, "a@b", false}, {day, "2027-01-31", true}, {day, "2027-02-31", false}, {plain, "", true},
	} {
		if _, problem := (field{name: "v", kind: c.kind}).read(input{"v": c.in}); (problem == "") != c.ok {
			t.Errorf("kind %d %q: problem %q", c.kind, c.in, problem)
		}
	}
	if _, problem := (field{name: "v", label: "name", required: true}).read(input{}); problem != "is missing the name" {
		t.Errorf("got %q", problem)
	}
}

func TestTagsAndMentions(t *testing.T) {
	text := "Shipped it! #Go #go #हिंदी (#web3) a#b https://x.y/#frag `#inline`\n```c\n#include <stdio.h>\n// @nobody\n```\nthanks @Asha_R, mail me@example.com"
	if got := strings.Join(unique(tagShape, text, 8), " "); got != "go हिंदी web3" {
		t.Errorf("tags: %q", got)
	}
	if got := strings.Join(unique(mentionShape, text, 5), " "); got != "asha_r" {
		t.Errorf("mentions: %q", got)
	}
}

func TestPasswords(t *testing.T) {
	stored, err := newPassword("correct horse")
	if err != nil || !passwordMatches("correct horse", stored) || passwordMatches("wrong", stored) || passwordMatches("", "") {
		t.Errorf("stored %q, err %v", stored, err)
	}
}

func TestStreaks(t *testing.T) {
	// 20:00 UTC is already the next day in India
	today := time.Date(2027, 2, 28, 20, 0, 0, 0, time.UTC) // 1 March there
	for _, c := range []struct {
		days             string
		current, longest int
	}{
		{"", 0, 0},
		{"2027-03-01", 1, 1},
		{"2027-02-27 2027-02-28 2027-03-01", 3, 3},
		{"2027-02-27 2027-02-28", 2, 2}, // today is not over yet
		{"2027-02-26 2027-02-27", 0, 2},
		{"2026-12-30 2026-12-31 2027-01-01 2027-02-28", 1, 3},
	} {
		var days []activeDay
		for _, d := range strings.Fields(c.days) {
			days = append(days, activeDay{d, 1})
		}
		if current, longest := streaks(days, today); current != c.current || longest != c.longest {
			t.Errorf("%q: got %d and %d, want %d and %d", c.days, current, longest, c.current, c.longest)
		}
	}
}

func TestPlaces(t *testing.T) {
	for place, want := range map[string]string{
		"Ofis Square, Noida": "Noida IN", "NSUT, New Delhi": "New Delhi IN", "Greater Noida": "Greater Noida IN",
		"Online": " true", "Venue to be announced": " ", "Dubai Internet City, Dubai": "Dubai AE",
	} {
		e := event{Place: place}
		e.locate()
		got := e.City + " " + e.Country
		if e.Online {
			got += "true"
		}
		if got != want {
			t.Errorf("%q: got %q, want %q", place, got, want)
		}
	}
	for _, c := range places.Countries {
		if _, err := time.LoadLocation(c.TZ); err != nil {
			t.Error(err)
		}
	}
	for _, c := range places.Cities {
		if _, err := time.LoadLocation(zoneOf(c.Name, c.Country)); err != nil {
			t.Error(err)
		}
	}
	start := time.Date(2027, 7, 1, 17, 0, 0, 0, time.UTC)
	end := start.Add(2 * time.Hour)
	if got := formatEventDate(&start, &end, zone(zoneOf("San Francisco", "US"))); got != "1 Jul 2027, 10 AM – 12 PM" {
		t.Error(got)
	}
}

func TestQRTokens(t *testing.T) {
	s := &Server{key: []byte("0123456789abcdef0123456789abcdef")}
	now := time.Date(2027, 1, 20, 10, 0, 0, 0, time.UTC)
	token := s.qrToken("event-1", now.Unix()/60)
	for name, c := range map[string]struct {
		event, token string
		at           time.Time
		want         bool
	}{
		"fresh":       {"event-1", token, now, true},
		"last minute": {"event-1", token, now.Add(qrMinutes * time.Minute), true},
		"too old":     {"event-1", token, now.Add((qrMinutes + 1) * time.Minute), false},
		"from later":  {"event-1", token, now.Add(-time.Minute), false},
		"other event": {"event-2", token, now, false},
		"made up":     {"event-1", token[:len(token)-1] + "g", now, false},
		"empty":       {"event-1", "", now, false},
	} {
		if got := s.goodToken(c.event, c.token, c.at); got != c.want {
			t.Errorf("%s: got %v", name, got)
		}
	}
	if (&Server{}).goodToken("event-1", (&Server{}).qrToken("event-1", now.Unix()/60), now) {
		t.Error("a server without a key accepts tokens")
	}
}

func TestLevels(t *testing.T) {
	for earned, want := range map[int]string{-100: "Newcomer", 0: "Newcomer", 99: "Newcomer", 100: "Explorer", 1499: "Maker", 9999: "Legend"} {
		if now, next := levelOf(earned); now.Name != want || (next == nil) != (want == "Legend") {
			t.Errorf("%d: got %v, %v", earned, now, next)
		}
	}
}
