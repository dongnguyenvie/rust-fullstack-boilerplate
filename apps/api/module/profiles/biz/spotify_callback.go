package biz

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/lib/pq"

	"api/common/ids"
	"api/component/cache"
	"api/internal/enum"
	"api/module/profiles/model"
)

// Callback results handed back to the app (PRO-160).
const (
	spotifyConnected = "connected"
	spotifyDenied    = "denied"
	spotifyFailed    = "failed"
)

// SpotifyCallbackStore is what the callback needs from storage.
type SpotifyCallbackStore interface {
	// StoreAccount upserts a by (user, provider) and removes the same external account from any
	// other member (one Spotify account belongs to one member, PRO-160).
	StoreAccount(ctx context.Context, a model.ConnectedAccount) error
}

// SpotifyCallback stores the account Spotify's redirect names and says where to send the browser.
type SpotifyCallback struct {
	store SpotifyCallbackStore
	d     Deps
	oauth cache.Typed[oauthState]
}

// NewSpotifyCallback returns the use case.
func NewSpotifyCallback(store SpotifyCallbackStore, d Deps) *SpotifyCallback {
	return &SpotifyCallback{store: store, d: d, oauth: newOAuthStates(d)}
}

// Run stores the account and returns where to send the browser. Never fails.
func (u *SpotifyCallback) Run(ctx context.Context, code, state, oauthErr string) string {
	client := enum.OAuthClientWeb
	if strings.HasPrefix(state, string(enum.OAuthClientMobile)+".") {
		client = enum.OAuthClientMobile
	}
	if state == "" {
		return u.returnURL(client, spotifyFailed)
	}
	saved, found, err := u.oauth.Get(ctx, state)
	_ = u.oauth.Delete(ctx, state)
	if err != nil || !found {
		return u.returnURL(client, spotifyFailed)
	}
	if oauthErr != "" || code == "" {
		if oauthErr == "access_denied" {
			return u.returnURL(saved.Client, spotifyDenied)
		}
		return u.returnURL(saved.Client, spotifyFailed)
	}
	if err := u.connect(ctx, saved, code); err != nil {
		u.d.Log.WarnContext(ctx, "profiles: spotify connect failed", "userId", saved.UserID, "err", err)
		return u.returnURL(saved.Client, spotifyFailed)
	}
	return u.returnURL(saved.Client, spotifyConnected)
}

func (u *SpotifyCallback) connect(ctx context.Context, saved oauthState, code string) error {
	tokens, err := u.d.Spotify.ExchangeCode(ctx, code, saved.Verifier, u.d.SpotifyRedirectURI)
	if err != nil {
		return err
	}
	me, err := u.d.Spotify.Me(ctx, tokens.AccessToken)
	if err != nil {
		return err
	}
	artists, err := u.d.Spotify.TopArtists(ctx, tokens.AccessToken, model.SpotifyTopArtistsStored)
	if err != nil {
		return err
	}
	access, err := u.d.Cipher.Encrypt(tokens.AccessToken)
	if err != nil {
		return err
	}
	var refresh *string
	if tokens.RefreshToken != "" {
		r, err := u.d.Cipher.Encrypt(tokens.RefreshToken)
		if err != nil {
			return err
		}
		refresh = &r
	}
	topArtists, err := json.Marshal(artists)
	if err != nil {
		return err
	}
	now := u.d.Clock.Now()
	return u.store.StoreAccount(ctx, model.ConnectedAccount{
		ID: ids.New(), UserID: saved.UserID, Provider: model.ProviderSpotify, ExternalID: me.ID,
		DisplayName: me.DisplayName, AccessToken: access, RefreshToken: refresh, TokenExpiresAt: tokens.ExpiresAt,
		Scopes: pq.StringArray(tokens.Scopes), TopArtists: topArtists, RefreshedAt: now, CreatedAt: now, UpdatedAt: now,
	})
}

func (u *SpotifyCallback) returnURL(client enum.OAuthClient, result string) string {
	if client == enum.OAuthClientMobile {
		return model.SpotifyMobileReturnURL + "?result=" + result
	}
	return strings.TrimRight(u.d.PublicWebURL, "/") + "/app/profile?spotify=" + result
}
