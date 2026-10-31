package biz

import (
	"context"

	"api/module/notifications/model"
)

// GetPreferencesStore is what reading the toggles needs from storage.
type GetPreferencesStore interface {
	GetPreferences(ctx context.Context, userID string) (model.Preferences, bool, error)
}

// GetPreferences returns the member's toggles (all on until changed).
type GetPreferences struct{ store GetPreferencesStore }

// NewGetPreferences returns the use case.
func NewGetPreferences(store GetPreferencesStore, _ Deps) *GetPreferences {
	return &GetPreferences{store: store}
}

// Run returns the toggles.
func (u *GetPreferences) Run(ctx context.Context, userID string) (model.Preferences, error) {
	p, ok, err := u.store.GetPreferences(ctx, userID)
	if err != nil {
		return model.Preferences{}, err
	}
	if !ok {
		return model.DefaultPreferences(userID), nil
	}
	return p, nil
}
