package biz

import (
	"context"

	"api/module/notifications/model"
)

// The listeners turn the events of other modules (topics in their ports, payloads in
// model/events.go) into the queued push or the token cleanup they ask for (NTF-1, NTF-9). Each
// returns an error to retry; the push job ids keep a retry from pushing twice.

// OnSignedOutStore is what the sign-out listener needs from storage.
type OnSignedOutStore interface {
	// DeleteTokens drops the tokens of a member, of one device when deviceID is set.
	DeleteTokens(ctx context.Context, userID, deviceID string) error
}

// OnSignedOut drops the tokens of the device that signed out (NTF-9).
type OnSignedOut struct{ store OnSignedOutStore }

// NewOnSignedOut returns the listener.
func NewOnSignedOut(store OnSignedOutStore, _ Deps) *OnSignedOut { return &OnSignedOut{store: store} }

// Run drops the device's tokens.
func (u *OnSignedOut) Run(ctx context.Context, e model.SignedOutEvent) error {
	return u.store.DeleteTokens(ctx, e.UserID, e.DeviceID)
}
