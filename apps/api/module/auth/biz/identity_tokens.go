package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// IdentityVerifier checks provider tokens against the provider keys (ACC-13, ACC-171, ACC-172).
// Any refusal is returned as is; the use cases map it to INVALID_ID_TOKEN.
type IdentityVerifier interface {
	Google(ctx context.Context, idToken string, audiences []string) (port.VerifiedIdentity, error)
	Apple(ctx context.Context, identityToken, rawNonce string, audiences []string) (port.VerifiedIdentity, error)
	FacebookLimited(ctx context.Context, token, appID, nonce string) (port.VerifiedIdentity, error)
	FacebookAccessToken(ctx context.Context, token, appID, appSecret string) (port.VerifiedIdentity, error)
}

// tokenChecks verifies provider tokens for the verify and sign-in use cases.
type tokenChecks struct{ d Deps }

func (t tokenChecks) google(ctx context.Context, idToken string) (port.VerifiedIdentity, error) {
	if len(t.d.Settings.GoogleClientIDs) == 0 {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	v, err := t.d.Verifier.Google(ctx, idToken, t.d.Settings.GoogleClientIDs)
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}

func (t tokenChecks) apple(ctx context.Context, identityToken, rawNonce string) (port.VerifiedIdentity, error) {
	if len(t.d.Settings.AppleAudiences) == 0 {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	v, err := t.d.Verifier.Apple(ctx, identityToken, rawNonce, t.d.Settings.AppleAudiences)
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}

func (t tokenChecks) facebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (port.VerifiedIdentity, error) {
	appID := t.d.Settings.FacebookAppID
	if appID == "" {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	var (
		v   port.VerifiedIdentity
		err error
	)
	if kind == enum.FacebookTokenKindLimitedLogin {
		if nonce == "" {
			return port.VerifiedIdentity{}, model.ErrInvalidIDToken
		}
		v, err = t.d.Verifier.FacebookLimited(ctx, token, appID, nonce)
	} else {
		if t.d.Settings.FacebookSecret == "" {
			return port.VerifiedIdentity{}, model.ErrInvalidIDToken
		}
		v, err = t.d.Verifier.FacebookAccessToken(ctx, token, appID, t.d.Settings.FacebookSecret)
	}
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}
