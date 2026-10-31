package biz

import "context"

// RevokeAppleGrant gives a grant back to Apple (ACC-63).
type RevokeAppleGrant struct{ d Deps }

// NewRevokeAppleGrant returns the use case.
func NewRevokeAppleGrant(d Deps) *RevokeAppleGrant { return &RevokeAppleGrant{d: d} }

// Run revokes the grant; an error asks the caller's job to retry.
func (u *RevokeAppleGrant) Run(ctx context.Context, refreshTokenEnc, clientID string) error {
	return u.d.Grants.Revoke(ctx, refreshTokenEnc, clientID)
}
