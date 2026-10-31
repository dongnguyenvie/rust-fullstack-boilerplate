package biz

import (
	"context"
	"strings"

	"api/internal/enum"
	"api/module/auth/port"
)

// SignInWithAppleStore is the sign-in storage plus the Apple grant.
type SignInWithAppleStore interface {
	SignInStore
	AppleGrantStore
}

// SignInWithApple signs in with an Apple identity token; Apple sends the name on the first sign-in only.
type SignInWithApple struct {
	store  SignInWithAppleStore
	d      Deps
	signer signer
	checks tokenChecks
}

// NewSignInWithApple returns the use case.
func NewSignInWithApple(store SignInWithAppleStore, d Deps) *SignInWithApple {
	return &SignInWithApple{store: store, d: d, signer: newSigner(store, d), checks: tokenChecks{d}}
}

// Run verifies the token, signs the member in and stores the grant (ACC-17).
func (u *SignInWithApple) Run(ctx context.Context, identityToken, rawNonce, givenName, familyName, authorizationCode string, sc SignInContext) (port.AuthPayload, error) {
	v, err := u.checks.apple(ctx, identityToken, rawNonce)
	if err != nil {
		return port.AuthPayload{}, err
	}
	in := fromVerified(enum.AuthProviderApple, v)
	in.name = nil
	if name := strings.TrimSpace(strings.Join(nonEmpty(givenName, familyName), " ")); name != "" {
		in.name = &name
	}
	payload, err := u.signer.signIn(ctx, in, sc, false)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if authorizationCode != "" && v.Audience != "" {
		appleGrant(ctx, u.store, u.d, v.Subject, authorizationCode, v.Audience)
	}
	return payload, nil
}

func nonEmpty(values ...string) []string {
	out := values[:0:0]
	for _, v := range values {
		if v != "" {
			out = append(out, v)
		}
	}
	return out
}
