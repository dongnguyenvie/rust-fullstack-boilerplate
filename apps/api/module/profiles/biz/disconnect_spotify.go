package biz

import (
	"context"

	"api/module/profiles/model"
)

// DisconnectSpotifyStore is what disconnecting needs from storage.
type DisconnectSpotifyStore interface {
	DeleteAccounts(ctx context.Context, userID, provider string) error
}

// DisconnectSpotify is PRO-164: the row and every cached artist and track go at once.
type DisconnectSpotify struct{ store DisconnectSpotifyStore }

// NewDisconnectSpotify returns the use case.
func NewDisconnectSpotify(store DisconnectSpotifyStore, _ Deps) *DisconnectSpotify {
	return &DisconnectSpotify{store: store}
}

// Run removes the member's Spotify connection. Idempotent.
func (u *DisconnectSpotify) Run(ctx context.Context, userID string) error {
	return u.store.DeleteAccounts(ctx, userID, model.ProviderSpotify)
}
