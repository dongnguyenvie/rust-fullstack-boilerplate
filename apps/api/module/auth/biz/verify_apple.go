package biz

import (
	"context"

	"api/module/auth/port"
)

// VerifyApple checks an Apple identity token and its nonce.
type VerifyApple struct{ checks tokenChecks }

// NewVerifyApple returns the use case.
func NewVerifyApple(d Deps) *VerifyApple { return &VerifyApple{checks: tokenChecks{d}} }

// Run verifies the token.
func (u *VerifyApple) Run(ctx context.Context, identityToken, rawNonce string) (port.VerifiedIdentity, error) {
	return u.checks.apple(ctx, identityToken, rawNonce)
}
