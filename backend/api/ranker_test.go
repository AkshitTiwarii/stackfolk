package api

import (
	"testing"
	"time"
)

func TestRankerAntiGamingAndFairness(t *testing.T) {
	now := time.Now()
	prof := newAffinityProfile()

	clean := post{
		ID:        "clean",
		AuthorID:  "small",
		Kind:      "shipped",
		Text:      "Just shipped our WebRTC voice lounge with live RMS speaking meters and clean Go signaling.",
		Tags:      []string{"go", "webrtc"},
		DemoURL:   "https://example.com/demo",
		Likes:     12,
		Replies:   4,
		CreatedAt: now.Add(-2 * time.Hour),
	}
	spammy := post{
		ID:        "spam",
		AuthorID:  "huge",
		Kind:      "",
		Text:      "BUY BUY BUY BUY BUY CHECK CHECK CHECK @aaa @bbb @ccc @ddd @eee @fff @ggg #a #b #c #d #e #f #g #h",
		Tags:      []string{"a", "b", "c", "d", "e", "f", "g", "h"},
		Likes:     12,
		Replies:   4,
		CreatedAt: now.Add(-2 * time.Hour),
	}
	seenA, seenB := map[string]int{}, map[string]int{}
	sClean := scoreCandidate(clean, prof, authorStats{followers: 10, postCount: 3, createdAt: now.Add(-5 * 24 * time.Hour)}, seenA, "v1", now)
	sSpam := scoreCandidate(spammy, prof, authorStats{followers: 50000, postCount: 200, createdAt: now.Add(-365 * 24 * time.Hour)}, seenB, "v1", now)
	if sClean.score <= sSpam.score {
		t.Fatalf("expected clean small-creator artifact (%.2f) to beat spammy huge account (%.2f)", sClean.score, sSpam.score)
	}
}

func TestRankerPersonalizationAndMutedTag(t *testing.T) {
	now := time.Now()
	prof := newAffinityProfile()
	prof.tags["rust"] = 8.0
	prof.mutedTags["crypto"] = true

	rustPost := post{
		ID:        "rust",
		AuthorID:  "a1",
		Kind:      "shipped",
		Text:      "Built a fast HTTP router in Rust with zero allocations and clean benchmarks.",
		Tags:      []string{"rust"},
		Likes:     5,
		CreatedAt: now.Add(-3 * time.Hour),
	}
	mutedPost := post{
		ID:        "crypto",
		AuthorID:  "a2",
		Kind:      "shipped",
		Text:      "Built a new token dashboard in crypto with live prices and charts.",
		Tags:      []string{"crypto"},
		Likes:     5,
		CreatedAt: now.Add(-3 * time.Hour),
	}
	s1 := scoreCandidate(rustPost, prof, authorStats{followers: 20}, map[string]int{}, "v1", now)
	s2 := scoreCandidate(mutedPost, prof, authorStats{followers: 20}, map[string]int{}, "v1", now)
	if s1.score <= s2.score {
		t.Fatalf("expected rust affinity (%.2f) to beat muted crypto tag (%.2f)", s1.score, s2.score)
	}
}

func TestRankerDiversitySpacing(t *testing.T) {
	now := time.Now()
	cands := []scoredPost{
		{p: post{ID: "1", AuthorID: "a"}, score: 10, bucket: "in_network", primary: "shipped:go"},
		{p: post{ID: "2", AuthorID: "a"}, score: 9.8, bucket: "in_network", primary: "shipped:go"},
		{p: post{ID: "3", AuthorID: "a"}, score: 9.6, bucket: "in_network", primary: "shipped:go"},
		{p: post{ID: "4", AuthorID: "b"}, score: 9.0, bucket: "affinity", primary: "question:react"},
		{p: post{ID: "5", AuthorID: "c"}, score: 8.5, bucket: "explore", primary: "team:flutter"},
	}
	out := diversityRerank(cands, 5)
	if len(out) != 5 {
		t.Fatalf("expected 5 items, got %d", len(out))
	}
	if out[0].AuthorID == out[1].AuthorID {
		t.Fatalf("expected author spacing so first two posts are not both by %s", out[0].AuthorID)
	}
	_ = now
}

func TestCleanPostTagsAndHandles(t *testing.T) {
	tags := cleanPostTags([]any{"#GoLang", "Next.js", "a", "REACT"}, []string{"golang"}, 8)
	if len(tags) != 3 || tags[0] != "golang" || tags[1] != "nextjs" || tags[2] != "react" {
		t.Fatalf("unexpected tags: %v", tags)
	}
	handles := cleanHandleList([]any{"@Stackfolk", "alice_1", "bad!", "alice_1"}, 5)
	if len(handles) != 2 || handles[0] != "stackfolk" || handles[1] != "alice_1" {
		t.Fatalf("unexpected handles: %v", handles)
	}
}

func TestOfficialTiersAndReservedHandles(t *testing.T) {
	if got := officialTier("stackfolk"); got != "org" {
		t.Fatalf("stackfolk tier = %q, want org", got)
	}
	for _, h := range []string{"akshit", "Akshit", "@rajan", "lavish"} {
		if got := officialTier(h); got != "team" {
			t.Fatalf("%s tier = %q, want team", h, got)
		}
	}
	if got := officialTier("randomdev"); got != "" {
		t.Fatalf("randomdev tier = %q, want empty", got)
	}
	for _, h := range []string{"akshit", "akshittiwari", "akshittiwarii", "stackfolk"} {
		if _, err := readHandle(input{"handle": h}); err == nil {
			t.Fatalf("expected reserved handle %q to be rejected for strangers", h)
		}
	}
	for _, h := range []string{"akshit", "akshittiwari", "akshittiwarii"} {
		if _, err := readHandleFor(input{"handle": h}, "akshittiwari29@gmail.com", "", false); err != nil {
			t.Fatalf("expected owner email to claim %q, got %v", h, err)
		}
		if _, err := readHandleFor(input{"handle": h}, "other@example.com", "akshit", false); err != nil {
			t.Fatalf("expected @akshit holder to claim %q, got %v", h, err)
		}
		if _, err := readHandleFor(input{"handle": h}, "rajan@example.com", "rajan", true); err != nil {
			t.Fatalf("expected founder exception for %q, got %v", h, err)
		}
	}
	if _, err := readHandleFor(input{"handle": "stackfolk"}, "akshittiwari29@gmail.com", "akshit", true); err == nil {
		t.Fatal("global reserved handle stackfolk should stay blocked")
	}
}
