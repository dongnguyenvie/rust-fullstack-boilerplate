package biz

import (
	"context"
	"math"
	"strings"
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
	FindPassport(ctx context.Context, userID string) (*model.Passport, error)
	DeletePassport(ctx context.Context, userID string) error
	ListRecents(ctx context.Context, userID string, limit int) ([]model.PassportRecent, error)
	// SetPassport upserts the passport and its recent, then keeps the newest keepRecents recents.
	SetPassport(ctx context.Context, p model.Passport, keepRecents int) error
	PassportsOf(ctx context.Context, userIDs []string) ([]model.Passport, error)
}

// Place is a catalog city; countryName is in the member's locale.
type Place struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	CountryCode string `json:"countryCode"`
	CountryName string `json:"countryName"`
}

// PassportStatus is the passport in use, the recent places and whether the plan allows it (DIS-112).
type PassportStatus struct {
	Active         *Place     `json:"active" doc:"The city in use, or null at the real location"`
	SetAt          *time.Time `json:"setAt"`
	Recent         []Place    `json:"recent" doc:"Last distinct places set, newest first"`
	CanUsePassport bool       `json:"canUsePassport"`
}

// PassportInput is a catalog id, or a point that snaps to the nearest city within 100 km.
type PassportInput struct {
	PlaceID *string
	Lat     *float64
	Lng     *float64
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

func (s *Service) localeOfUser(ctx context.Context, userID string) (string, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil || u == nil {
		return string(enum.LocaleEn), err
	}
	return u.Locale, nil
}

// SearchPlaces is DIS-110: catalog cities matching free text, accents ignored.
func (s *Service) SearchPlaces(ctx context.Context, userID, query string, first int) ([]Place, error) {
	if len([]rune(strings.TrimSpace(query))) < model.PlaceQueryMin {
		return []Place{}, nil
	}
	if first <= 0 {
		first = model.PlaceSearchDefault
	}
	limit := min(first, model.PlaceSearchMax)
	locale, err := s.localeOfUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := []Place{}
	for _, p := range s.Geocoding.Search(query, limit) {
		out = append(out, toPlace(p, locale))
	}
	return out, nil
}

// MyPassport is DIS-112; a passport the member is no longer entitled to is cleared on read (DIS-115).
func (s *Service) MyPassport(ctx context.Context, userID string) (PassportStatus, error) {
	row, err := s.Store.FindPassport(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	can, err := s.Entitlements.Has(ctx, userID, enum.PaidFeaturePassport)
	if err != nil {
		return PassportStatus{}, err
	}
	locale, err := s.localeOfUser(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	recents, err := s.Store.ListRecents(ctx, userID, model.PassportRecentMax)
	if err != nil {
		return PassportStatus{}, err
	}
	if row != nil && !can {
		if err := s.Store.DeletePassport(ctx, userID); err != nil {
			return PassportStatus{}, err
		}
		row = nil
	}
	status := PassportStatus{Recent: []Place{}, CanUsePassport: can}
	if row != nil {
		if p, ok := s.Geocoding.Get(row.PlaceID); ok {
			place := toPlace(p, locale)
			status.Active, status.SetAt = &place, &row.SetAt
		}
	}
	for _, r := range recents {
		if p, ok := s.Geocoding.Get(r.PlaceID); ok {
			status.Recent = append(status.Recent, toPlace(p, locale))
		}
	}
	return status, nil
}

// SetPassportLocation is DIS-111: swipe from a catalog city. Only real moves count against the
// DIS-118 daily limit; the limiter fails open.
func (s *Service) SetPassportLocation(ctx context.Context, userID string, in PassportInput) (PassportStatus, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	if u == nil || (u.Status != string(enum.MemberStatusActive) && u.Status != string(enum.MemberStatusPaused)) {
		return PassportStatus{}, model.ErrOnboardingRequired
	}
	can, err := s.Entitlements.Has(ctx, userID, enum.PaidFeaturePassport)
	if err != nil {
		return PassportStatus{}, err
	}
	if !can {
		return PassportStatus{}, model.ErrEntitlementRequired
	}
	place, ok := s.resolvePlace(in)
	if !ok {
		return PassportStatus{}, model.ErrPlaceNotFound
	}
	current, err := s.Store.FindPassport(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	if current == nil || current.PlaceID != place.ID {
		res, err := s.Limiter.Allow(ctx, "passport:changes:"+userID, rateRule(model.PassportChangesPerDay, model.PassportChangeWindow))
		if err == nil && !res.Allowed {
			return PassportStatus{}, model.ErrRateLimited.WithExtra("retryAfterSeconds", int(math.Ceil(res.RetryAfter.Seconds())))
		}
		now := s.Clock.Now()
		p := model.Passport{UserID: userID, PlaceID: place.ID, Lat: place.Lat, Lng: place.Lng, SetAt: now, CreatedAt: now}
		if err := s.Store.SetPassport(ctx, p, model.PassportRecentMax); err != nil {
			return PassportStatus{}, err
		}
	}
	return s.MyPassport(ctx, userID)
}

// ClearPassportLocation is DIS-111: back to the real location.
func (s *Service) ClearPassportLocation(ctx context.Context, userID string) (PassportStatus, error) {
	if err := s.Store.DeletePassport(ctx, userID); err != nil {
		return PassportStatus{}, err
	}
	return s.MyPassport(ctx, userID)
}

func (s *Service) resolvePlace(in PassportInput) (port.Place, bool) {
	if in.PlaceID != nil && *in.PlaceID != "" {
		return s.Geocoding.Get(*in.PlaceID)
	}
	if in.Lat == nil || in.Lng == nil {
		return port.Place{}, false
	}
	lat, lng := *in.Lat, *in.Lng
	if math.IsNaN(lat) || math.IsNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return port.Place{}, false
	}
	return s.Geocoding.Nearest(lat, lng, model.PassportSnapKm)
}

// AppliedPassports implements port.Passports (DIS-113, DIS-114).
func (s *Service) AppliedPassports(ctx context.Context, userIDs []string) (map[string]port.Place, error) {
	out := map[string]port.Place{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.PassportsOf(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		can, err := s.Entitlements.Has(ctx, r.UserID, enum.PaidFeaturePassport)
		if err != nil {
			return nil, err
		}
		if p, ok := s.Geocoding.Get(r.PlaceID); can && ok {
			out[r.UserID] = p
		}
	}
	return out, nil
}

// CountryName implements port.Passports.
func (s *Service) CountryName(code, locale string) string { return countryName(code, locale) }

// ClearPassport implements port.Passports: a plan back to Free sends the member home (DIS-115).
func (s *Service) ClearPassport(ctx context.Context, userID string) error {
	return s.Store.DeletePassport(ctx, userID)
}
