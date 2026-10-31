package biz

import (
	"context"

	"api/module/notifications/model"
)

// OnUserGoneStore is what the sign-out-everywhere and deletion listener needs from storage.
type OnUserGoneStore interface {
	DeleteTokens(ctx context.Context, userID, deviceID string) error
}

// OnUserGone drops the member's tokens (sign out everywhere, deletion).
type OnUserGone struct{ store OnUserGoneStore }

// NewOnUserGone returns the listener.
func NewOnUserGone(store OnUserGoneStore, _ Deps) *OnUserGone { return &OnUserGone{store: store} }

// Run drops all the member's tokens.
func (u *OnUserGone) Run(ctx context.Context, e model.UserEvent) error {
	return u.store.DeleteTokens(ctx, e.UserID, "")
}
