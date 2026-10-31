package biz

import (
	"context"
	"strings"

	"api/module/profiles/model"
)

// SearchSpotifyTracksStore is what the track search needs from storage.
type SearchSpotifyTracksStore interface {
	SpotifyAccountStore
}

// SearchSpotifyTracks searches Spotify's catalog for the anthem.
type SearchSpotifyTracks struct {
	session spotifySession
	d       Deps
}

// NewSearchSpotifyTracks returns the use case.
func NewSearchSpotifyTracks(store SearchSpotifyTracksStore, d Deps) *SearchSpotifyTracks {
	return &SearchSpotifyTracks{session: spotifySession{store: store, d: d}, d: d}
}

// Run searches the catalog; a blank query finds nothing.
func (u *SearchSpotifyTracks) Run(ctx context.Context, userID, query string) ([]SpotifyTrack, error) {
	token, err := u.session.accessToken(ctx, userID)
	if err != nil {
		return nil, err
	}
	q := strings.TrimSpace(query)
	if q == "" {
		return []SpotifyTrack{}, nil
	}
	tracks, err := u.d.Spotify.SearchTracks(ctx, token, q, model.SpotifySearchLimit)
	if err != nil {
		return nil, u.session.unavailable(ctx, err)
	}
	return toTracks(tracks), nil
}
