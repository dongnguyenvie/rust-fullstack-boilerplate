package biz

import (
	"context"
	"time"

	"golang.org/x/text/language"
	"golang.org/x/text/language/display"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// Geocoding is the place catalog (DIS-110).
type Geocoding interface {
	Search(query string, limit int) []port.Place
	Get(id string) (port.Place, bool)
	Nearest(lat, lng, maxKm float64) (port.Place, bool)
}

// PassportStore persists passports and their recents (DIS-111, DIS-112).
type PassportStore interface {
	MyAccountStore
	FindPassport(ctx context.Context, userID string) (*model.Passport, error)
	DeletePassport(ctx context.Context, userID string) error
	ListRecents(ctx context.Context, userID string, limit int) ([]model.PassportRecent, error)
	// SetPassport upserts the passport and its recent, then keeps the newest keepRecents recents.
	SetPassport(ctx context.Context, p model.Passport, keepRecents int) error
	PassportsOf(ctx context.Context, userIDs []string) ([]model.Passport, error)
}

// Place is a catalog city; CountryName is in the member's locale.
type Place struct {
	ID          string
	Name        string
	CountryCode string
	CountryName string
}

// PassportStatus is the passport in use, the recent places and whether the plan allows it (DIS-112).
type PassportStatus struct {
	Active         *Place
	SetAt          *time.Time
	Recent         []Place
	CanUsePassport bool
}

func countryName(code, locale string) string {
	tag := language.English
	if locale == string(enum.LocaleVi) {
		tag = language.Vietnamese
	}
	region, err := language.ParseRegion(code)
	if err != nil {
		return code
	}
	if name := display.Regions(tag).Name(region); name != "" {
		return name
	}
	return code
}

func toPlace(p port.Place, locale string) Place {
	return Place{ID: p.ID, Name: p.Name, CountryCode: p.CountryCode, CountryName: countryName(p.CountryCode, locale)}
}

func localeOfUser(ctx context.Context, store MyAccountStore, userID string) (string, error) {
	m, err := store.FindUser(ctx, userID)
	if err != nil || m == nil {
		return string(enum.LocaleEn), err
	}
	return m.Locale, nil
}

// MyPassport is DIS-112; a passport the member is no longer entitled to is cleared on read
// (DIS-115). Setting and clearing the passport share it.
type MyPassport struct {
	store PassportStore
	d     Deps
}

// NewMyPassport returns the use case.
func NewMyPassport(store PassportStore, d Deps) *MyPassport { return &MyPassport{store: store, d: d} }

// Run returns the passport status.
func (u *MyPassport) Run(ctx context.Context, userID string) (PassportStatus, error) {
	row, err := u.store.FindPassport(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	can, err := u.d.Entitlements.Has(ctx, userID, enum.PaidFeaturePassport)
	if err != nil {
		return PassportStatus{}, err
	}
	locale, err := localeOfUser(ctx, u.store, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	recents, err := u.store.ListRecents(ctx, userID, model.PassportRecentMax)
	if err != nil {
		return PassportStatus{}, err
	}
	if row != nil && !can {
		if err := u.store.DeletePassport(ctx, userID); err != nil {
			return PassportStatus{}, err
		}
		row = nil
	}
	status := PassportStatus{Recent: []Place{}, CanUsePassport: can}
	if row != nil {
		if p, ok := u.d.Geocoding.Get(row.PlaceID); ok {
			place := toPlace(p, locale)
			status.Active, status.SetAt = &place, &row.SetAt
		}
	}
	for _, r := range recents {
		if p, ok := u.d.Geocoding.Get(r.PlaceID); ok {
			status.Recent = append(status.Recent, toPlace(p, locale))
		}
	}
	return status, nil
}
