package biz

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"

	"api/component/cache"
	"api/internal/enum"
	"api/module/profiles/model"
)

// oauthState is what the authorize step remembers for the callback.
type oauthState struct {
	UserID   string
	Verifier string
	Client   enum.OAuthClient
}

func newOAuthStates(d Deps) cache.Typed[oauthState] {
	return cache.NewTyped[oauthState](d.Cache, "spotify:oauth:")
}

func randomB64(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// ConnectSpotify is PRO-160: the authorize URL to open in a browser; `state` carries the client so
// even a lost state can send the member back. It needs no storage.
type ConnectSpotify struct {
	d     Deps
	oauth cache.Typed[oauthState]
}

// NewConnectSpotify returns the use case.
func NewConnectSpotify(d Deps) *ConnectSpotify {
	return &ConnectSpotify{d: d, oauth: newOAuthStates(d)}
}

// Run returns the authorize URL.
func (u *ConnectSpotify) Run(ctx context.Context, userID string, client enum.OAuthClient) (string, error) {
	if u.d.SpotifyRedirectURI == "" {
		return "", model.ErrSpotifyUnavailable
	}
	verifier := randomB64(32)
	state := string(client) + "." + randomB64(24)
	if err := u.oauth.Set(ctx, state, oauthState{UserID: userID, Verifier: verifier, Client: client}, model.SpotifyStateTTL); err != nil {
		return "", err
	}
	sum := sha256.Sum256([]byte(verifier))
	return u.d.Spotify.AuthorizeURL(state, base64.RawURLEncoding.EncodeToString(sum[:]), u.d.SpotifyRedirectURI), nil
}
