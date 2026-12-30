package api

import (
	"bytes"
	"encoding/base64"
	pic "image"
	"image/color"
	"image/png"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPreviews(t *testing.T) {
	photo := "/api/images/" + newID()
	show := func(p preview) string {
		w := httptest.NewRecorder()
		if err := (&request{w: w}).preview(p); err != nil {
			t.Fatal(err)
		}
		return w.Body.String()
	}
	html := show(memberPreview(&member{Name: `Asha "<script>`, Handle: "asha", Email: "secret@example.com", Headline: "Go developer", Bio: "Builds\n\nthings", Avatar: photo}))
	for _, want := range []string{`content="Go developer · Builds things"`, siteURL + photo + "/share.jpg", siteURL + "/u/asha", `content="summary"`} {
		if !strings.Contains(html, want) {
			t.Errorf("missing %s in %s", want, html)
		}
	}
	for _, bad := range []string{"<script>", "secret@"} {
		if strings.Contains(html, bad) {
			t.Errorf("%s is in the page", bad)
		}
	}
	html = show(communityPreview(&community{Name: "Pune Gophers", Slug: "pune-gophers", Tagline: "Weekly Go meetups"}))
	for _, want := range []string{"Join Pune Gophers on Stackfolk", `content="Weekly Go meetups"`, siteURL + "/og.jpg", "summary_large_image"} {
		if !strings.Contains(html, want) {
			t.Errorf("missing %s in %s", want, html)
		}
	}
}

func TestSquareJPEG(t *testing.T) {
	wide := pic.NewNRGBA(pic.Rect(0, 0, 40, 20)) // see-through except for one red half
	for x := range 20 {
		for y := range 20 {
			wide.Set(x, y, color.NRGBA{255, 0, 0, 255})
		}
	}
	var file bytes.Buffer
	if err := png.Encode(&file, wide); err != nil {
		t.Fatal(err)
	}
	webp, err := base64.StdEncoding.DecodeString("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA")
	if err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string][]byte{"png": file.Bytes(), "webp": webp} {
		out, err := squareJPEG(data)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		got, kind, err := pic.Decode(bytes.NewReader(out))
		if err != nil || kind != "jpeg" || got.Bounds().Dx() != shareSide || got.Bounds().Dy() != shareSide {
			t.Fatalf("%s: got %s %v, %v", name, kind, got, err)
		}
		if name == "png" {
			if r, g, _, _ := got.At(150, 300).RGBA(); r>>8 < 240 || g>>8 > 20 {
				t.Error("the picture is not in the middle")
			}
			if _, g, _, _ := got.At(450, 300).RGBA(); g>>8 < 240 {
				t.Error("see-through parts are not white")
			}
		}
	}
	if _, err := squareJPEG([]byte("not a picture")); err == nil {
		t.Error("read something that is not a picture")
	}
}
