package biz

import (
	"context"
	"errors"

	"api/common/apperror"
	"api/module/profiles/model"
)

// SpotifyAccountStore is what keeping a member's Spotify token fresh needs from storage.
type SpotifyAccountStore interface {
	Account(ctx context.Context, userID, provider string) (*model.ConnectedAccount, error)
	UpdateAccount(ctx context.Context, id string, cols map[string]any) error
	DeleteAccount(ctx context.Context, id string) error
}

// spotifySession is the shared step of the Spotify use cases that call the Web API for a member:
// the access token, refreshed when it is about to expire (PRO-163).
type spotifySession struct {
	store SpotifyAccountStore
	d     Deps
}

func (s spotifySession) accessToken(ctx context.Context, userID string) (string, error) {
	row, err := s.store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil {
		return "", err
	}
	if row == nil {
		return "", model.ErrSpotifyNotConnected
	}
	token, err := s.fresh(ctx, *row)
	if err != nil {
		return "", s.unavailable(ctx, err)
	}
	if token == "" {
		return "", model.ErrSpotifyNotConnected
	}
	return token, nil
}

// fresh is PRO-163: the access token, refreshed when it is about to expire; a revoked grant
// disconnects the account and returns "".
func (s spotifySession) fresh(ctx context.Context, row model.ConnectedAccount) (string, error) {
	now := s.d.Clock.Now()
	if row.TokenExpiresAt.Add(-model.SpotifyTokenSkew).After(now) {
		return s.d.Cipher.Decrypt(row.AccessToken)
	}
	if row.RefreshToken == nil {
		return "", s.store.DeleteAccount(ctx, row.ID)
	}
	refresh, err := s.d.Cipher.Decrypt(*row.RefreshToken)
	if err != nil {
		return "", err
	}
	tokens, err := s.d.Spotify.Refresh(ctx, refresh)
	if errors.Is(err, ErrSpotifyRevoked) {
		return "", s.store.DeleteAccount(ctx, row.ID)
	}
	if err != nil {
		return "", err
	}
	access, err := s.d.Cipher.Encrypt(tokens.AccessToken)
	if err != nil {
		return "", err
	}
	cols := map[string]any{"access_token": access, "token_expires_at": tokens.ExpiresAt, "updated_at": now}
	if tokens.RefreshToken != "" {
		r, err := s.d.Cipher.Encrypt(tokens.RefreshToken)
		if err != nil {
			return "", err
		}
		cols["refresh_token"] = r
	}
	if err := s.store.UpdateAccount(ctx, row.ID, cols); err != nil {
		return "", err
	}
	return tokens.AccessToken, nil
}

// unavailable turns a Spotify failure into SPOTIFY_UNAVAILABLE; client errors pass through.
func (s spotifySession) unavailable(ctx context.Context, err error) error {
	var ae *apperror.Error
	if errors.As(err, &ae) {
		return err
	}
	s.d.Log.WarnContext(ctx, "profiles: spotify call failed", "err", err)
	return model.ErrSpotifyUnavailable.Wrap(err)
}
