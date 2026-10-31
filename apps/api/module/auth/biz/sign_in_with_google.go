package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/port"
)

// SignInWithGoogle signs in with a Google id token.
type SignInWithGoogle struct {
	signer signer
	checks tokenChecks
}

// NewSignInWithGoogle returns the use case.
func NewSignInWithGoogle(store SignInStore, d Deps) *SignInWithGoogle {
	return &SignInWithGoogle{signer: newSigner(store, d), checks: tokenChecks{d}}
}

// Run verifies the token and signs the member in.
func (u *SignInWithGoogle) Run(ctx context.Context, idToken string, sc SignInContext) (port.AuthPayload, error) {
	v, err := u.checks.google(ctx, idToken)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return u.signer.signIn(ctx, fromVerified(enum.AuthProviderGoogle, v), sc, false)
}
