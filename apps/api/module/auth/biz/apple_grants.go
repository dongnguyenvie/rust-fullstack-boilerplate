package biz

import "context"

// AppleGrants exchanges and revokes Sign in with Apple grants (ACC-17, ACC-63).
type AppleGrants interface {
	// Exchange returns the encrypted refresh token, or "" when Apple refused or the key is not set.
	Exchange(ctx context.Context, authorizationCode, clientID string) string
	// Revoke returns an error so the caller's job retries; a no-op without the key.
	Revoke(ctx context.Context, refreshTokenEnc, clientID string) error
}

// AppleGrantStore stores the exchanged grant on the Apple identity.
type AppleGrantStore interface {
	SetAppleGrant(ctx context.Context, subject, refreshTokenEnc, clientID string) error
}

// appleGrant exchanges the authorization code and stores the grant (ACC-17), for sign-in and the
// port. Best effort: a failed exchange never fails the sign-in.
func appleGrant(ctx context.Context, store AppleGrantStore, d Deps, subject, authorizationCode, clientID string) {
	enc := d.Grants.Exchange(ctx, authorizationCode, clientID)
	if enc == "" {
		return
	}
	if err := store.SetAppleGrant(ctx, subject, enc, clientID); err != nil {
		d.Log.WarnContext(ctx, "apple_grant_store_failed", "err", err)
	}
}
