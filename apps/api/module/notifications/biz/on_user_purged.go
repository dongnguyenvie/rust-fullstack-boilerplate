package biz

import (
	"context"
	"errors"

	"api/module/notifications/model"
)

// OnUserPurgedStore is what the purge listener needs from storage.
type OnUserPurgedStore interface {
	DeleteTokens(ctx context.Context, userID, deviceID string) error
	DeletePreferences(ctx context.Context, userID string) error
	// DeleteUserMarketing is MKT-6: the purge drops consent and deliveries; suppression hashes stay.
	DeleteUserMarketing(ctx context.Context, userID string) error
}

// OnUserPurged also drops the member's settings and marketing data (MKT-6).
type OnUserPurged struct{ store OnUserPurgedStore }

// NewOnUserPurged returns the listener.
func NewOnUserPurged(store OnUserPurgedStore, _ Deps) *OnUserPurged {
	return &OnUserPurged{store: store}
}

// Run drops the member's tokens, settings and marketing data.
func (u *OnUserPurged) Run(ctx context.Context, e model.UserEvent) error {
	return errors.Join(
		u.store.DeleteTokens(ctx, e.UserID, ""),
		u.store.DeletePreferences(ctx, e.UserID),
		u.store.DeleteUserMarketing(ctx, e.UserID),
	)
}
