package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
)

// RevokeAppleGrant is the users.revoke-apple-grant job.
type RevokeAppleGrant struct{ d Deps }

// NewRevokeAppleGrant returns the use case; it needs no storage.
func NewRevokeAppleGrant(d Deps) *RevokeAppleGrant { return &RevokeAppleGrant{d: d} }

// Run gives the grant back to Apple.
func (u *RevokeAppleGrant) Run(ctx context.Context, payload []byte) error {
	var j appleRevokeJob
	if err := json.Unmarshal(payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return u.d.Accounts.RevokeAppleGrant(ctx, j.RefreshTokenEnc, j.ClientID)
}
