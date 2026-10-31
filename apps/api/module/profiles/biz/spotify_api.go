package biz

import (
	"context"
	"errors"
	"time"

	"api/module/profiles/model"
)

// SpotifyTokens are what a code exchange or a refresh returns. RefreshToken may be empty on a
// refresh: the stored one is kept then.
type SpotifyTokens struct {
	AccessToken  string
	RefreshToken string
	ExpiresAt    time.Time
	Scopes       []string
}

// SpotifyMe is the connected Spotify account.
type SpotifyMe struct {
	ID          string
	DisplayName *string
}

// ErrSpotifyRevoked is a refresh refused with invalid_grant: the member removed the app (PRO-163).
var ErrSpotifyRevoked = errors.New("spotify: grant revoked")

// SpotifyAPI is the Spotify Web API (Authorization Code with PKCE), or the dev stub when
// SPOTIFY_CLIENT_ID is empty (PRO-167); the vendor driver sits in module/profiles/spotify
// (ENG-350). Tokens never leave the server.
type SpotifyAPI interface {
	AuthorizeURL(state, codeChallenge, redirectURI string) string
	ExchangeCode(ctx context.Context, code, codeVerifier, redirectURI string) (SpotifyTokens, error)
	Refresh(ctx context.Context, refreshToken string) (SpotifyTokens, error)
	Me(ctx context.Context, accessToken string) (SpotifyMe, error)
	TopArtists(ctx context.Context, accessToken string, limit int) ([]model.SpotifyArtist, error)
	TopTracks(ctx context.Context, accessToken string, limit int) ([]model.SpotifyTrack, error)
	SearchTracks(ctx context.Context, accessToken, query string, limit int) ([]model.SpotifyTrack, error)
	// Track is nil when the id is unknown.
	Track(ctx context.Context, accessToken, id string) (*model.SpotifyTrack, error)
}
