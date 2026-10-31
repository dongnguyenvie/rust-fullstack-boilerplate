package biz

import (
	"context"
	"math"
	"time"

	"api/module/users/geocoding"
	"api/module/users/model"
)

// UpdateLocationStore is what storing the position needs from storage.
type UpdateLocationStore interface {
	UpdateOnboardingStore
}

// LocationInput is the device position and its IANA zone (PRO-8, PRO-12).
type LocationInput struct {
	Lat      float64
	Lng      float64
	TimeZone string
}

func isTimeZone(tz string) bool {
	if tz == "" || tz == "Local" {
		return false
	}
	_, err := time.LoadLocation(tz)
	return err == nil
}

// UpdateLocation stores the coordinates as given (PRO-8, PRO-10). Updates closer together than
// USERS_LOCATION_MIN_INTERVAL_S are ignored unless the member moved more than 1 km.
type UpdateLocation struct {
	store UpdateLocationStore
	d     Deps
	me    *MyAccount
}

// NewUpdateLocation returns the use case.
func NewUpdateLocation(store UpdateLocationStore, d Deps) *UpdateLocation {
	return &UpdateLocation{store: store, d: d, me: NewMyAccount(store, d)}
}

// Run stores the position and returns the account.
func (u *UpdateLocation) Run(ctx context.Context, userID string, in LocationInput) (Me, error) {
	if math.IsNaN(in.Lat) || math.IsNaN(in.Lng) || in.Lat < -90 || in.Lat > 90 || in.Lng < -180 || in.Lng > 180 {
		return Me{}, model.ErrInvalidLocation
	}
	tz := ""
	if isTimeZone(in.TimeZone) {
		tz = in.TimeZone
	}
	m, err := u.me.Member(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	now := u.d.Clock.Now()
	interval := u.d.Settings.LocationMinInterval
	if interval <= 0 {
		interval = model.LocationMinInterval
	}
	recent := m.LocationUpdatedAt != nil && m.Lat != nil && m.Lng != nil && now.Sub(*m.LocationUpdatedAt) < interval
	moved := !recent || geocoding.DistanceKm(*m.Lat, *m.Lng, in.Lat, in.Lng) > model.LocationThrottleBypassKm
	fields := map[string]any{}
	if moved {
		fields["lat"], fields["lng"], fields["location_updated_at"] = in.Lat, in.Lng, now
		if tz != "" {
			fields["time_zone"] = tz
		}
	} else if tz != "" && tz != m.TimeZone {
		fields["time_zone"] = tz
	}
	if len(fields) > 0 {
		if err := u.store.UpdateUser(ctx, userID, fields); err != nil {
			return Me{}, err
		}
	}
	return u.me.Run(ctx, userID)
}
