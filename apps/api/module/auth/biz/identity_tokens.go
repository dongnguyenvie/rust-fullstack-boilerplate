package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// IdentityVerifier checks provider tokens against the provider keys (ACC-13, ACC-171, ACC-172).
// Any refusal is returned as is; the service maps it to INVALID_ID_TOKEN.
type IdentityVerifier interface {
	Google(ctx context.Context, idToken string, audiences []string) (port.VerifiedIdentity, error)
	Apple(ctx context.Context, identityToken, rawNonce string, audiences []string) (port.VerifiedIdentity, error)
	FacebookLimited(ctx context.Context, token, appID, nonce string) (port.VerifiedIdentity, error)
	FacebookAccessToken(ctx context.Context, token, appID, appSecret string) (port.VerifiedIdentity, error)
}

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

// VerifyGoogle checks a Google id token.
func (s *Service) VerifyGoogle(ctx context.Context, idToken string) (port.VerifiedIdentity, error) {
	if len(s.Settings.GoogleClientIDs) == 0 {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	v, err := s.Verifier.Google(ctx, idToken, s.Settings.GoogleClientIDs)
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}

// VerifyApple checks an Apple identity token and its nonce.
func (s *Service) VerifyApple(ctx context.Context, identityToken, rawNonce string) (port.VerifiedIdentity, error) {
	if len(s.Settings.AppleAudiences) == 0 {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	v, err := s.Verifier.Apple(ctx, identityToken, rawNonce, s.Settings.AppleAudiences)
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}

// VerifyFacebook checks a Graph access token or a Limited Login token (ACC-171, ACC-172).
func (s *Service) VerifyFacebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (port.VerifiedIdentity, error) {
	appID := s.Settings.FacebookAppID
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
		v, err = s.Verifier.FacebookLimited(ctx, token, appID, nonce)
	} else {
		if s.Settings.FacebookSecret == "" {
			return port.VerifiedIdentity{}, model.ErrInvalidIDToken
		}
		v, err = s.Verifier.FacebookAccessToken(ctx, token, appID, s.Settings.FacebookSecret)
	}
	if err != nil {
		return port.VerifiedIdentity{}, model.ErrInvalidIDToken
	}
	return v, nil
}

// StoreAppleGrant exchanges the authorization code and stores the grant (ACC-17). Best effort:
// a failed exchange never fails the sign-in.
func (s *Service) StoreAppleGrant(ctx context.Context, subject, authorizationCode, clientID string) {
	enc := s.Grants.Exchange(ctx, authorizationCode, clientID)
	if enc == "" {
		return
	}
	if err := s.Store.SetAppleGrant(ctx, subject, enc, clientID); err != nil {
		s.Log.WarnContext(ctx, "apple_grant_store_failed", "err", err)
	}
}

// RevokeAppleGrant gives a grant back to Apple (ACC-63).
func (s *Service) RevokeAppleGrant(ctx context.Context, refreshTokenEnc, clientID string) error {
	return s.Grants.Revoke(ctx, refreshTokenEnc, clientID)
}
