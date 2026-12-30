package api

import (
	"slices"
	"testing"
)

func TestReadChatMediaValidation(t *testing.T) {
	if m, err := readChatMedia(input{}); err != nil || m != nil {
		t.Fatalf("expected nil,nil got %v,%v", m, err)
	}
	if m, err := readChatMedia(input{"media": map[string]any{"kind": "sticker", "id": "shipped", "title": "Shipped"}}); err != nil || m.Kind != "sticker" || m.ID != "shipped" {
		t.Fatalf("valid sticker failed: %v, %v", m, err)
	}
	if _, err := readChatMedia(input{"media": map[string]any{"kind": "sticker", "id": "../bad"}}); err == nil {
		t.Fatal("expected invalid sticker id to fail")
	}
	if m, err := readChatMedia(input{"media": map[string]any{"kind": "gif", "id": "fx-rocket", "title": "Launch"}}); err != nil || m.ID != "fx-rocket" {
		t.Fatalf("valid built-in gif failed: %v, %v", m, err)
	}
	if m, err := readChatMedia(input{"media": map[string]any{"kind": "gif", "url": "https://media.giphy.com/media/abc123/giphy.gif", "title": "Yes"}}); err != nil || m.URL == "" {
		t.Fatalf("valid giphy url failed: %v, %v", m, err)
	}
	if _, err := readChatMedia(input{"media": map[string]any{"kind": "gif", "url": "https://evil.example/tracker.gif"}}); err == nil {
		t.Fatal("expected untrusted gif host to fail")
	}
	if _, err := readChatMedia(input{"media": map[string]any{"kind": "gif", "url": "http://media.giphy.com/media/abc/giphy.gif"}}); err == nil {
		t.Fatal("expected non-https gif url to fail")
	}
}

func TestReadMessageAllowsMediaOnly(t *testing.T) {
	if _, err := readMessage(input{"media": map[string]any{"kind": "sticker", "id": "lgtm"}}); err != nil {
		t.Fatalf("media-only message should be allowed: %v", err)
	}
	if _, err := readMessage(input{}); err == nil {
		t.Fatal("empty message with no photo or media should fail")
	}
}

func TestTypingHubLifecycle(t *testing.T) {
	var h typingHub
	h.set("room:c1:general:", "m1", "asha", "Asha")
	h.set("room:c1:general:", "m2", "mira", "Mira")
	got := h.active("room:c1:general:", "m1", nil)
	if len(got) != 1 || got[0]["handle"] != "mira" {
		t.Fatalf("expected only mira, got %v", got)
	}
	if blocked := h.active("room:c1:general:", "m1", []string{"m2"}); len(blocked) != 0 {
		t.Fatalf("expected blocked user filtered, got %v", blocked)
	}
	h.clear("room:c1:general:", "m2")
	if empty := h.active("room:c1:general:", "m1", nil); len(empty) != 0 {
		t.Fatalf("expected empty after clear, got %v", empty)
	}
}

func TestReactionEmojiUnique(t *testing.T) {
	seen := []string{}
	for _, e := range reactionEmoji {
		if slices.Contains(seen, e) {
			t.Fatalf("duplicate reaction emoji: %s", e)
		}
		seen = append(seen, e)
	}
}
