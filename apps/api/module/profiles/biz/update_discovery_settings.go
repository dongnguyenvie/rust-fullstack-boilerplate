package biz

import (
	"context"
	"slices"

	"api/internal/enum"
	"api/module/profiles/model"
)

// UpdateDiscoverySettingsInput is a partial update; ranges are checked here.
type UpdateDiscoverySettingsInput struct {
	MaxDistanceKm  *int
	AgeMin         *int
	AgeMax         *int
	ShowGenders    []enum.Gender
	WidenWhenEmpty *bool
}

// UpdateDiscoverySettingsStore is what the settings update needs from storage.
type UpdateDiscoverySettingsStore interface {
	MyDiscoverySettingsStore
	SaveDiscovery(ctx context.Context, p model.DiscoveryPreference) error
}

// UpdateDiscoverySettings is PRO-50..52. The genders shown are the member's interestedIn, saved
// through the users module.
type UpdateDiscoverySettings struct {
	store UpdateDiscoverySettingsStore
	d     Deps
	view  *MyDiscoverySettings
}

// NewUpdateDiscoverySettings returns the use case.
func NewUpdateDiscoverySettings(store UpdateDiscoverySettingsStore, d Deps) *UpdateDiscoverySettings {
	return &UpdateDiscoverySettings{store: store, d: d, view: NewMyDiscoverySettings(store, d)}
}

// Run saves the given settings and returns them.
func (u *UpdateDiscoverySettings) Run(ctx context.Context, userID string, in UpdateDiscoverySettingsInput) (DiscoverySettingsView, error) {
	m, err := memberOf(ctx, u.d.Members, userID)
	if err != nil {
		return DiscoverySettingsView{}, err
	}
	now := u.d.Clock.Now()
	current, err := u.store.Discovery(ctx, userID)
	if err != nil {
		return DiscoverySettingsView{}, err
	}
	if current == nil {
		d := defaultSettings(userID, m.Birthday, now)
		current = &d
	}
	next := *current
	if in.MaxDistanceKm != nil {
		next.MaxDistanceKm = *in.MaxDistanceKm
	}
	if in.AgeMin != nil {
		next.AgeMin = *in.AgeMin
	}
	if in.AgeMax != nil {
		next.AgeMax = *in.AgeMax
	}
	if in.WidenWhenEmpty != nil {
		next.WidenWhenEmpty = *in.WidenWhenEmpty
	}
	if next.MaxDistanceKm < model.MaxDistanceMinKm || next.MaxDistanceKm > model.MaxDistanceMaxKm {
		return DiscoverySettingsView{}, model.ErrInvalidDistance
	}
	if next.AgeMin < model.DiscoveryAgeMin || next.AgeMax > model.DiscoveryAgeMax || next.AgeMin > next.AgeMax {
		return DiscoverySettingsView{}, model.ErrInvalidAgeRange
	}
	next.UpdatedAt = now
	if err := u.store.SaveDiscovery(ctx, next); err != nil {
		return DiscoverySettingsView{}, err
	}
	if in.ShowGenders != nil {
		var unique []enum.Gender
		for _, g := range in.ShowGenders {
			if !slices.Contains(unique, g) {
				unique = append(unique, g)
			}
		}
		if err := u.d.Members.SetInterestedIn(ctx, userID, unique); err != nil {
			return DiscoverySettingsView{}, err
		}
	}
	return u.view.Run(ctx, userID)
}
