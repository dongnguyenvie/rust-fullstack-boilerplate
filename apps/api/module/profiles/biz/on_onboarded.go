package biz

import (
	"context"

	"api/module/profiles/model"
)

// OnOnboardedStore is what the onboarding listener needs from storage.
type OnOnboardedStore interface {
	// EnsureDiscovery inserts p when the member has no settings row yet.
	EnsureDiscovery(ctx context.Context, p model.DiscoveryPreference) error
}

// OnOnboarded is PRO-50..51: the default settings are stored once the birthday is known, so
// discovery can join on a real row.
type OnOnboarded struct {
	store OnOnboardedStore
	d     Deps
}

// NewOnOnboarded returns the listener.
func NewOnOnboarded(store OnOnboardedStore, d Deps) *OnOnboarded {
	return &OnOnboarded{store: store, d: d}
}

// Run stores the default settings (idempotent: an existing row is kept).
func (u *OnOnboarded) Run(ctx context.Context, ev model.UserLifecycle) error {
	userID := ev.UserID
	if userID == "" {
		return nil
	}
	m, err := u.d.Members.Member(ctx, userID)
	if err != nil || m == nil {
		return err
	}
	return u.store.EnsureDiscovery(ctx, defaultSettings(userID, m.Birthday, u.d.Clock.Now()))
}
