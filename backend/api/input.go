package api

import (
	"math"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf16"
)

// input is a JSON request body. Values keep whatever type the browser sent.
type input map[string]any

// str turns a value into text. Missing values become "".
func str(v any) string {
	switch v := v.(type) {
	case string:
		// Postgres cannot store this character
		return strings.ReplaceAll(v, "\x00", "")
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	case bool:
		return strconv.FormatBool(v)
	}
	return ""
}

func trim(s string) string {
	return strings.TrimFunc(s, func(r rune) bool { return unicode.IsSpace(r) || r == '\uFEFF' })
}

// length counts the way browsers do, so limits match the maxlength of the forms.
func length(s string) int { return len(utf16.Encode([]rune(s))) }

func (in input) text(key string, max int) string { return cut(trim(str(in[key])), max) }

func cut(s string, max int) string {
	n := 0
	for i, r := range s {
		if n += utf16.RuneLen(r); n > max {
			return s[:i]
		}
	}
	return s
}

func (in input) truthy(key string) bool {
	switch v := in[key].(type) {
	case nil:
		return false
	case bool:
		return v
	case string:
		return v != ""
	case float64:
		return v != 0
	}
	return true
}

func (in input) date(key string) (*time.Time, error) {
	if !in.truthy(key) {
		return nil, nil
	}
	s := str(in[key])
	for _, layout := range []string{time.RFC3339, "2006-01-02T15:04Z07:00", time.DateOnly} {
		if t, err := time.Parse(layout, s); err == nil {
			t = t.UTC().Truncate(time.Millisecond)
			return &t, nil
		}
	}
	return nil, failField(400, "That date is not valid.", key)
}

// number reads a number sent as a number or as text. ok is false when it is neither.
func number(v any) (n float64, ok bool) {
	switch v := v.(type) {
	case float64:
		return v, true
	case string:
		n, err := strconv.ParseFloat(trim(v), 64)
		return n, err == nil && !math.IsInf(n, 0) && !math.IsNaN(n)
	}
	return 0, false
}

const isoLayout = "2006-01-02T15:04:05.000Z"

func iso(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.UTC().Format(isoLayout)
	return &s
}
