package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/port"
)

// VerifyFacebook checks a Graph access token or a Limited Login token (ACC-171, ACC-172).
type VerifyFacebook struct{ checks tokenChecks }

// NewVerifyFacebook returns the use case.
func NewVerifyFacebook(d Deps) *VerifyFacebook { return &VerifyFacebook{checks: tokenChecks{d}} }

// Run verifies the token.
func (u *VerifyFacebook) Run(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (port.VerifiedIdentity, error) {
	return u.checks.facebook(ctx, token, kind, nonce)
}
