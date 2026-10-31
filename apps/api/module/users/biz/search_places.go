package biz

import (
	"context"
	"strings"

	"api/module/users/model"
)

// SearchPlacesStore is what the place search needs from storage.
type SearchPlacesStore interface {
	MyAccountStore
}

// SearchPlaces is DIS-110: catalog cities matching free text, accents ignored.
type SearchPlaces struct {
	store SearchPlacesStore
	d     Deps
}

// NewSearchPlaces returns the use case.
func NewSearchPlaces(store SearchPlacesStore, d Deps) *SearchPlaces {
	return &SearchPlaces{store: store, d: d}
}

// Run searches the catalog.
func (u *SearchPlaces) Run(ctx context.Context, userID, query string, first int) ([]Place, error) {
	if len([]rune(strings.TrimSpace(query))) < model.PlaceQueryMin {
		return []Place{}, nil
	}
	if first <= 0 {
		first = model.PlaceSearchDefault
	}
	limit := min(first, model.PlaceSearchMax)
	locale, err := localeOfUser(ctx, u.store, userID)
	if err != nil {
		return nil, err
	}
	out := []Place{}
	for _, p := range u.d.Geocoding.Search(query, limit) {
		out = append(out, toPlace(p, locale))
	}
	return out, nil
}
