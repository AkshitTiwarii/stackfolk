package api

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"html/template"
	pic "image"
	"image/color"
	"image/jpeg"
	_ "image/png" // so that pic.Decode can read it
	"strings"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp" // the same
)

// Link previews. WhatsApp, X, LinkedIn and others read a shared link without running the app, so vercel.json
// sends them here for profiles and communities. People get the normal page.

const (
	siteURL       = "https://www.stackfolk.org"
	shareSide     = 600         // of the square picture, in pixels
	maxPicturePix = 5000 * 5000 // a small file can unpack to a huge picture
)

type preview struct {
	Title, Text, URL, Image string
	Card                    string // how X shows it
	Width, Height           int
}

var previewPage = template.Must(template.New("").Parse(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{.Title}}</title>
<meta name="description" content="{{.Text}}">
<link rel="canonical" href="{{.URL}}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Stackfolk">
<meta property="og:url" content="{{.URL}}">
<meta property="og:title" content="{{.Title}}">
<meta property="og:description" content="{{.Text}}">
<meta property="og:image" content="{{.Image}}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="{{.Width}}">
<meta property="og:image:height" content="{{.Height}}">
<meta property="og:image:alt" content="{{.Title}}">
<meta name="twitter:card" content="{{.Card}}">
<meta name="twitter:site" content="@stackfolk_">
<meta name="twitter:title" content="{{.Title}}">
<meta name="twitter:description" content="{{.Text}}">
<meta name="twitter:image" content="{{.Image}}">
</head>
<body><h1>{{.Title}}</h1><p>{{.Text}}</p><p><a href="{{.URL}}">Open on Stackfolk</a></p></body>
</html>
`))

// newPreview uses the uploaded picture, or the one of the site when there is none.
func newPreview(title, text, path, picture string) preview {
	p := preview{title, oneLine(text), siteURL + path, siteURL + "/og.jpg", "summary_large_image", 1200, 630}
	if uploaded.MatchString(picture) {
		p.Image, p.Card, p.Width, p.Height = siteURL+picture+"/share.jpg", "summary", shareSide, shareSide
	}
	return p
}

// oneLine puts a text on one line and shortens it to what the apps show.
func oneLine(text string) string {
	text = strings.Join(strings.Fields(text), " ")
	if short := cut(text, 200); short != text {
		return strings.TrimSpace(short) + "…"
	}
	return text
}

func (r *request) preview(p preview) error {
	var b bytes.Buffer
	if err := previewPage.Execute(&b, p); err != nil {
		return err
	}
	r.w.Header().Set("Content-Type", "text/html; charset=utf-8")
	r.w.Header().Set("Cache-Control", "public, max-age=300")
	return r.raw(200, b.Bytes())
}

func memberPreview(m *member) preview {
	about := []string{}
	for _, v := range []string{trim(m.Headline), trim(m.Bio)} {
		if v != "" {
			about = append(about, v)
		}
	}
	text := strings.Join(about, " · ")
	if text == "" {
		text = "See what " + m.Name + " is building on Stackfolk, the social network for builders."
	}
	return newPreview(fmt.Sprintf("%s (@%s) | Stackfolk", m.Name, m.Handle), text, "/u/"+m.Handle, m.Avatar)
}

func communityPreview(c *community) preview {
	return newPreview("Join "+c.Name+" on Stackfolk", strings.TrimSuffix(c.Tagline+" · "+c.About, " · "), "/c/"+c.Slug, c.Logo)
}

// missing is the answer for something that does not exist or is not public: the preview of the site itself.
func missing(r *request, err error) error {
	var known *httpError
	if !errors.As(err, &known) || known.status != 404 {
		return err
	}
	return r.preview(newPreview("Stackfolk | The social network for builders",
		"Meet developers, designers and founders. Share what you build, find teammates and join events.", "/", ""))
}

func (s *Server) shareMember(r *request) error {
	m, err := s.memberByHandle(r.Context(), r.id)
	if err != nil {
		return missing(r, err)
	}
	return r.preview(memberPreview(m))
}

func (s *Server) shareCommunity(r *request) error {
	c, err := s.publicCommunity(r.Context(), strings.ToLower(r.id))
	if err != nil {
		return missing(r, err)
	}
	return r.preview(communityPreview(c))
}

func (s *Server) publicCommunity(ctx context.Context, slug string) (*community, error) {
	c, err := s.communityBySlug(ctx, slug)
	if err == nil && c.Status != "approved" {
		return nil, fail(404, noCommunity)
	}
	return c, err
}

// sharePicture is a public picture as a square JPEG, because not every app can show a WebP.
func (s *Server) sharePicture(r *request) error {
	im, err := s.readImage(r.Context(), r.id)
	if err != nil {
		return err
	}
	if im.Scope != "" {
		return fail(404, "Picture not found.")
	}
	data, err := squareJPEG(im.Data)
	if err != nil {
		return err
	}
	r.w.Header().Set("Content-Type", "image/jpeg")
	r.w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	return r.raw(200, data)
}

// squareJPEG fits the whole picture on a white square.
func squareJPEG(data []byte) ([]byte, error) {
	size, _, err := pic.DecodeConfig(bytes.NewReader(data))
	if err != nil || size.Width < 1 || size.Height < 1 || size.Width > maxPicturePix/size.Height {
		return nil, fail(404, "Picture not found.")
	}
	from, _, err := pic.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fail(404, "Picture not found.")
	}
	longest := max(size.Width, size.Height)
	w, h := max(1, size.Width*shareSide/longest), max(1, size.Height*shareSide/longest)
	x, y := (shareSide-w)/2, (shareSide-h)/2
	to := pic.NewRGBA(pic.Rect(0, 0, shareSide, shareSide))
	draw.Draw(to, to.Bounds(), pic.NewUniform(color.White), pic.Point{}, draw.Src)
	draw.CatmullRom.Scale(to, pic.Rect(x, y, x+w, y+h), from, from.Bounds(), draw.Over, nil)
	var b bytes.Buffer
	err = jpeg.Encode(&b, to, &jpeg.Options{Quality: 86})
	return b.Bytes(), err
}
