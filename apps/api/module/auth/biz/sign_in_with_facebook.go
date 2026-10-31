package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/port"
)

// SignInWithFacebook signs in with a Facebook token (ACC-170..174).
type SignInWithFacebook struct {
	signer signer
	checks tokenChecks
}

// NewSignInWithFacebook returns the use case.
func NewSignInWithFacebook(store SignInStore, d Deps) *SignInWithFacebook {
	return &SignInWithFacebook{signer: newSigner(store, d), checks: tokenChecks{d}}
}

// Run verifies the token and signs the member in.
func (u *SignInWithFacebook) Run(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string, sc SignInContext) (port.AuthPayload, error) {
	v, err := u.checks.facebook(ctx, token, kind, nonce)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return u.signer.signIn(ctx, fromVerified(enum.AuthProviderFacebook, v), sc, false)
}
