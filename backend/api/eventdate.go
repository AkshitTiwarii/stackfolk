package api

import (
	"fmt"
	"time"
)

// Indian time. Events elsewhere are entered and shown in the time of their city.
var ist = time.FixedZone("IST", 5*3600+30*60)

func clock(t time.Time) string {
	if t.Minute() == 0 {
		return t.Format("3 PM")
	}
	return t.Format("3:04 PM")
}

// formatEventDate gives "26 Dec 2026, 10 AM – 2 PM", "1 – 7 Jan 2027", or just the date for all-day events.
// Keep it in step with src/lib/eventDate.js.
func formatEventDate(startsAt, endsAt *time.Time, in *time.Location) string {
	if startsAt == nil {
		return ""
	}
	const full = "2 Jan 2006"
	a := startsAt.In(in)
	b := a
	if endsAt != nil {
		b = endsAt.In(in)
	}
	if a.Format(full) == b.Format(full) {
		midnight := a.Hour() == 0 && a.Minute() == 0
		switch {
		case midnight && (endsAt == nil || (b.Hour() == 23 && b.Minute() == 59)):
			return a.Format(full)
		case endsAt == nil:
			return fmt.Sprintf("%s, %s", a.Format(full), clock(a))
		}
		return fmt.Sprintf("%s, %s – %s", a.Format(full), clock(a), clock(b))
	}
	start := "2"
	if a.Year() != b.Year() {
		start = full
	} else if a.Month() != b.Month() {
		start = "2 Jan"
	}
	return a.Format(start) + " – " + b.Format(full)
}
