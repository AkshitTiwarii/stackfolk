package api

import (
	_ "embed"
	"encoding/json"
	"net/url"
	"slices"
	"strings"
	"time"
	_ "time/tzdata" // the server may not have the time zones itself
)

// The countries events can be in, and the cities we know. The site uses the same file.
//
//go:embed cities.json
var citiesJSON []byte

type city struct {
	Name    string `json:"name"`
	Country string `json:"country"`
	TZ      string `json:"tz"`
}

var places = func() (p struct {
	Countries []struct {
		Code string `json:"code"`
		Name string `json:"name"`
		TZ   string `json:"tz"`
	} `json:"countries"`
	Cities []city `json:"cities"`
}) {
	if err := json.Unmarshal(citiesJSON, &p); err != nil {
		panic(err)
	}
	return p
}()

const homeZone = "Asia/Kolkata"

func findCity(name, country string) *city {
	i := slices.IndexFunc(places.Cities, func(c city) bool {
		return strings.EqualFold(c.Name, name) && (country == "" || c.Country == country)
	})
	if i < 0 {
		return nil
	}
	return &places.Cities[i]
}

// zoneOf is the time zone events in a city are shown in.
func zoneOf(cityName, country string) string {
	if c := findCity(cityName, country); c != nil && c.TZ != "" {
		return c.TZ
	}
	for _, c := range places.Countries {
		if c.Code == country {
			return c.TZ
		}
	}
	return homeZone
}

func zone(name string) *time.Location {
	if name == "" || name == homeZone {
		return ist
	}
	loc, err := time.LoadLocation(name)
	if err != nil {
		return ist
	}
	return loc
}

// readPlace checks a city and country. A city we do not know is fine, a country is not.
func readPlace(in input) (cityName, country string, err error) {
	cityName, country = in.text("city", 60), strings.ToUpper(in.text("country", 2))
	known := false
	for _, c := range places.Countries {
		known = known || c.Code == country
	}
	if country != "" && !known {
		return "", "", failField(400, "Choose a country from the list.", "country")
	}
	if cityName != "" && country == "" {
		return "", "", failField(400, "Choose the country too.", "country")
	}
	if c := findCity(cityName, country); c != nil && cityName != "" {
		cityName = c.Name // one spelling, so events of a city stay together
	}
	return cityName, country, nil
}

// locate works out the city of an event from its place, for events from before there was a field for it.
func (e *event) locate() {
	if e.Country != "" || e.Online {
		return
	}
	place := strings.ToLower(e.Place)
	if strings.HasPrefix(place, "online") {
		e.Online = true
		return
	}
	found := city{}
	for _, c := range places.Cities {
		if len(c.Name) > len(found.Name) && strings.Contains(place, strings.ToLower(c.Name)) {
			found = c
		}
	}
	if found.Name != "" {
		e.City, e.Country, e.Timezone = found.Name, found.Country, zoneOf(found.Name, found.Country)
	}
}

// where is a rough guess from the visitor's network, which Vercel adds to each request. Nothing is stored.
func (s *Server) where(r *request) error {
	name, country := "", ""
	if s.vercel {
		name, _ = url.PathUnescape(r.Header.Get("X-Vercel-IP-City"))
		country = r.Header.Get("X-Vercel-IP-Country")
	}
	return r.json(200, object{"city": cut(name, 60), "country": cut(country, 2)})
}
