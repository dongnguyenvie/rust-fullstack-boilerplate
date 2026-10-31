package biz

import (
	"context"

	"api/module/auth/port"
)

// VerifyGoogle checks a Google id token.
type VerifyGoogle struct{ checks tokenChecks }

// NewVerifyGoogle returns the use case.
func NewVerifyGoogle(d Deps) *VerifyGoogle { return &VerifyGoogle{checks: tokenChecks{d}} }

// Run verifies the token.
func (u *VerifyGoogle) Run(ctx context.Context, idToken string) (port.VerifiedIdentity, error) {
	return u.checks.google(ctx, idToken)
}
