package biz

import (
	"context"

	"api/module/notifications/model"
)

type prefStore interface {
	GetPreferences(ctx context.Context, userID string) (model.Preferences, bool, error)
	// SavePreferences upserts the member's row with the changed toggles and returns it.
	SavePreferences(ctx context.Context, userID string, changes map[string]any) (model.Preferences, error)
	DeletePreferences(ctx context.Context, userID string) error
}

// Preferences returns the member's toggles (all on until changed).
func (s *Service) Preferences(ctx context.Context, userID string) (model.Preferences, error) {
	p, ok, err := s.store.GetPreferences(ctx, userID)
	if err != nil {
		return model.Preferences{}, err
	}
	if !ok {
		return model.DefaultPreferences(userID), nil
	}
	return p, nil
}

// PreferencesPatch changes only the given toggles (NTF-13).
type PreferencesPatch struct {
	NewMatch, NewMessage, SuperLike, AccountUpdates *bool
}

// UpdatePreferences changes the given toggles.
func (s *Service) UpdatePreferences(ctx context.Context, userID string, in PreferencesPatch) (model.Preferences, error) {
	changes := map[string]any{}
	for col, v := range map[string]*bool{
		"new_match": in.NewMatch, "new_message": in.NewMessage, "super_like": in.SuperLike, "account_updates": in.AccountUpdates,
	} {
		if v != nil {
			changes[col] = *v
		}
	}
	return s.store.SavePreferences(ctx, userID, changes)
}
