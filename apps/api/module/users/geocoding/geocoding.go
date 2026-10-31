// Package geocoding is the place search of passport (DIS-110): the city catalog bundled with the
// API, no network and no paid geocoder. A hosted geocoder can replace it behind the biz interface.
package geocoding

import (
	"math"
	"sort"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"api/module/users/port"
)

type city struct {
	id          string
	name        string
	countryCode string
	lat, lng    float64
	populationK int
	aliases     []string
}

type indexed struct {
	place      port.Place
	population int
	// keys are the folded name first, then the folded aliases.
	keys []string
}

// Catalog is the bundled city list.
type Catalog struct {
	cities []indexed
	byID   map[string]port.Place
}

// New indexes the bundled cities.
func New() *Catalog {
	c := &Catalog{byID: make(map[string]port.Place, len(cities))}
	for _, row := range cities {
		p := port.Place{ID: row.id, Name: row.name, CountryCode: row.countryCode, Lat: row.lat, Lng: row.lng}
		keys := []string{Fold(row.name)}
		for _, a := range row.aliases {
			keys = append(keys, Fold(a))
		}
		c.cities = append(c.cities, indexed{place: p, population: row.populationK, keys: keys})
		c.byID[p.ID] = p
	}
	return c
}

// Fold lower-cases, drops accents (đ → d) and keeps single spaces: `Hà Nội` and `ha noi` fold alike.
func Fold(s string) string {
	var b strings.Builder
	space := false
	for _, r := range norm.NFD.String(s) {
		switch {
		case unicode.Is(unicode.Mn, r):
			continue
		case r == 'đ' || r == 'Đ':
			r = 'd'
		}
		if unicode.IsLetter(r) || unicode.IsNumber(r) {
			if space && b.Len() > 0 {
				b.WriteByte(' ')
			}
			space = false
			b.WriteRune(unicode.ToLower(r))
		} else {
			space = true
		}
	}
	return b.String()
}

func squash(s string) string { return strings.ReplaceAll(s, " ", "") }

// Search returns the best matches for free text, at most limit: name prefix first, then alias or
// word prefix, then substring anywhere (spaces ignored: `hanoi` finds `ha noi`); ties by population.
func (c *Catalog) Search(query string, limit int) []port.Place {
	q := Fold(query)
	if q == "" {
		return nil
	}
	type scored struct {
		city indexed
		rank int
	}
	var hits []scored
	for _, ct := range c.cities {
		rank := -1
		name := ct.keys[0]
		switch {
		case strings.HasPrefix(name, q) || strings.HasPrefix(squash(name), squash(q)):
			rank = 0
		case anyKey(ct.keys, func(k string) bool {
			if strings.HasPrefix(k, q) || strings.HasPrefix(squash(k), squash(q)) {
				return true
			}
			for _, w := range strings.Split(k, " ") {
				if strings.HasPrefix(w, q) {
					return true
				}
			}
			return false
		}):
			rank = 1
		case anyKey(ct.keys, func(k string) bool { return strings.Contains(squash(k), squash(q)) }):
			rank = 2
		}
		if rank >= 0 {
			hits = append(hits, scored{ct, rank})
		}
	}
	sort.SliceStable(hits, func(i, j int) bool {
		if hits[i].rank != hits[j].rank {
			return hits[i].rank < hits[j].rank
		}
		return hits[i].city.population > hits[j].city.population
	})
	out := make([]port.Place, 0, min(limit, len(hits)))
	for i := 0; i < len(hits) && i < limit; i++ {
		out = append(out, hits[i].city.place)
	}
	return out
}

func anyKey(keys []string, f func(string) bool) bool {
	for _, k := range keys {
		if f(k) {
			return true
		}
	}
	return false
}

// Get returns the place with the id.
func (c *Catalog) Get(id string) (port.Place, bool) {
	p, ok := c.byID[id]
	return p, ok
}

// Nearest returns the nearest place within maxKm of a point.
func (c *Catalog) Nearest(lat, lng, maxKm float64) (port.Place, bool) {
	var best port.Place
	found, bestKm := false, maxKm
	for _, ct := range c.cities {
		if km := DistanceKm(lat, lng, ct.place.Lat, ct.place.Lng); km <= bestKm {
			best, bestKm, found = ct.place, km, true
		}
	}
	return best, found
}

// DistanceKm is the great-circle distance.
func DistanceKm(lat1, lng1, lat2, lng2 float64) float64 {
	rad := math.Pi / 180
	a := math.Pow(math.Sin((lat2-lat1)*rad/2), 2) +
		math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Pow(math.Sin((lng2-lng1)*rad/2), 2)
	return 2 * 6371 * math.Asin(math.Min(1, math.Sqrt(a)))
}
