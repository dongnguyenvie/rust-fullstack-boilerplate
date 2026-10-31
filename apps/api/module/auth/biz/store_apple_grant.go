package biz

import "context"

// StoreAppleGrant exchanges the sign-in authorization code and stores the grant (ACC-17).
type StoreAppleGrant struct {
	store AppleGrantStore
	d     Deps
}

// NewStoreAppleGrant returns the use case.
func NewStoreAppleGrant(store AppleGrantStore, d Deps) *StoreAppleGrant {
	return &StoreAppleGrant{store: store, d: d}
}

// Run stores the grant; best effort.
func (u *StoreAppleGrant) Run(ctx context.Context, subject, authorizationCode, clientID string) {
	appleGrant(ctx, u.store, u.d, subject, authorizationCode, clientID)
}
