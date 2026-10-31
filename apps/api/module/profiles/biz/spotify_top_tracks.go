package biz

import (
	"context"

	"api/module/profiles/model"
)

// SpotifyTopTracksStore is what the anthem candidates need from storage.
type SpotifyTopTracksStore interface {
	SpotifyAccountStore
}

// SpotifyTopTracks are the anthem candidates (PRO-162).
type SpotifyTopTracks struct {
	session spotifySession
	d       Deps
}

// NewSpotifyTopTracks returns the use case.
func NewSpotifyTopTracks(store SpotifyTopTracksStore, d Deps) *SpotifyTopTracks {
	return &SpotifyTopTracks{session: spotifySession{store: store, d: d}, d: d}
}

// Run lists the member's top tracks.
func (u *SpotifyTopTracks) Run(ctx context.Context, userID string) ([]SpotifyTrack, error) {
	token, err := u.session.accessToken(ctx, userID)
	if err != nil {
		return nil, err
	}
	tracks, err := u.d.Spotify.TopTracks(ctx, token, model.SpotifyTopTracks)
	if err != nil {
		return nil, u.session.unavailable(ctx, err)
	}
	return toTracks(tracks), nil
}
