package biz

import (
	"context"
	"math"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// PassportInput is a catalog id, or a point that snaps to the nearest city within 100 km.
type PassportInput struct {
	PlaceID *string
	Lat     *float64
	Lng     *float64
}

// SetPassportLocation is DIS-111: swipe from a catalog city. Only real moves count against the
// DIS-118 daily limit; the limiter fails open.
type SetPassportLocation struct {
	store    PassportStore
	d        Deps
	passport *MyPassport
}

// NewSetPassportLocation returns the use case.
func NewSetPassportLocation(store PassportStore, d Deps) *SetPassportLocation {
	return &SetPassportLocation{store: store, d: d, passport: NewMyPassport(store, d)}
}

// Run sets the passport and returns its status.
func (u *SetPassportLocation) Run(ctx context.Context, userID string, in PassportInput) (PassportStatus, error) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	if m == nil || (m.Status != string(enum.MemberStatusActive) && m.Status != string(enum.MemberStatusPaused)) {
		return PassportStatus{}, model.ErrOnboardingRequired
	}
	can, err := u.d.Entitlements.Has(ctx, userID, enum.PaidFeaturePassport)
	if err != nil {
		return PassportStatus{}, err
	}
	if !can {
		return PassportStatus{}, model.ErrEntitlementRequired
	}
	place, ok := u.resolvePlace(in)
	if !ok {
		return PassportStatus{}, model.ErrPlaceNotFound
	}
	current, err := u.store.FindPassport(ctx, userID)
	if err != nil {
		return PassportStatus{}, err
	}
	if current == nil || current.PlaceID != place.ID {
		res, err := u.d.Limiter.Allow(ctx, "passport:changes:"+userID, rateRule(model.PassportChangesPerDay, model.PassportChangeWindow))
		if err == nil && !res.Allowed {
			return PassportStatus{}, model.ErrRateLimited.WithExtra("retryAfterSeconds", int(math.Ceil(res.RetryAfter.Seconds())))
		}
		now := u.d.Clock.Now()
		p := model.Passport{UserID: userID, PlaceID: place.ID, Lat: place.Lat, Lng: place.Lng, SetAt: now, CreatedAt: now}
		if err := u.store.SetPassport(ctx, p, model.PassportRecentMax); err != nil {
			return PassportStatus{}, err
		}
	}
	return u.passport.Run(ctx, userID)
}

func (u *SetPassportLocation) resolvePlace(in PassportInput) (port.Place, bool) {
	if in.PlaceID != nil && *in.PlaceID != "" {
		return u.d.Geocoding.Get(*in.PlaceID)
	}
	if in.Lat == nil || in.Lng == nil {
		return port.Place{}, false
	}
	lat, lng := *in.Lat, *in.Lng
	if math.IsNaN(lat) || math.IsNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return port.Place{}, false
	}
	return u.d.Geocoding.Nearest(lat, lng, model.PassportSnapKm)
}
