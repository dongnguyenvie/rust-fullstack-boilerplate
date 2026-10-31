package biz

import (
	"context"

	"api/module/notifications/model"
)

// UpdatePreferencesStore is what changing the toggles needs from storage.
type UpdatePreferencesStore interface {
	// SavePreferences upserts the member's row with the changed toggles and returns it.
	SavePreferences(ctx context.Context, userID string, changes map[string]any) (model.Preferences, error)
}

// PreferencesPatch changes only the given toggles (NTF-13).
type PreferencesPatch struct {
	NewMatch, NewMessage, SuperLike, AccountUpdates *bool
}

// UpdatePreferences changes the given toggles (NTF-13).
type UpdatePreferences struct{ store UpdatePreferencesStore }

// NewUpdatePreferences returns the use case.
func NewUpdatePreferences(store UpdatePreferencesStore, _ Deps) *UpdatePreferences {
	return &UpdatePreferences{store: store}
}

// Run changes the given toggles.
func (u *UpdatePreferences) Run(ctx context.Context, userID string, in PreferencesPatch) (model.Preferences, error) {
	changes := map[string]any{}
	for col, v := range map[string]*bool{
		"new_match": in.NewMatch, "new_message": in.NewMessage, "super_like": in.SuperLike, "account_updates": in.AccountUpdates,
	} {
		if v != nil {
			changes[col] = *v
		}
	}
	return u.store.SavePreferences(ctx, userID, changes)
}
