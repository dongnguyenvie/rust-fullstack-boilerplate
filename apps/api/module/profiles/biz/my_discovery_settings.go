package biz

import (
	"context"

	"api/internal/enum"
	"api/module/profiles/model"
)

// MyDiscoverySettingsStore is what the settings read needs from storage.
type MyDiscoverySettingsStore interface {
	Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error)
}

// MyDiscoverySettings reads the settings, or the defaults when none are stored yet.
type MyDiscoverySettings struct {
	store MyDiscoverySettingsStore
	d     Deps
}

// NewMyDiscoverySettings returns the use case.
func NewMyDiscoverySettings(store MyDiscoverySettingsStore, d Deps) *MyDiscoverySettings {
	return &MyDiscoverySettings{store: store, d: d}
}

// Run reads the member's discovery settings.
func (u *MyDiscoverySettings) Run(ctx context.Context, userID string) (DiscoverySettingsView, error) {
	m, err := memberOf(ctx, u.d.Members, userID)
	if err != nil {
		return DiscoverySettingsView{}, err
	}
	row, err := u.store.Discovery(ctx, userID)
	if err != nil {
		return DiscoverySettingsView{}, err
	}
	if row == nil {
		d := defaultSettings(userID, m.Birthday, u.d.Clock.Now())
		row = &d
	}
	genders := m.InterestedIn
	if genders == nil {
		genders = []enum.Gender{}
	}
	return DiscoverySettingsView{
		MaxDistanceKm: row.MaxDistanceKm, AgeMin: row.AgeMin, AgeMax: row.AgeMax,
		ShowGenders: genders, WidenWhenEmpty: row.WidenWhenEmpty,
	}, nil
}
