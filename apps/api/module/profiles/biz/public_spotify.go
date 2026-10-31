package biz

import (
	"context"

	"api/module/profiles/model"
)

// PublicSpotifyStore is what the public Spotify read needs from storage.
type PublicSpotifyStore interface {
	Accounts(ctx context.Context, userIDs []string, provider string) ([]model.ConnectedAccount, error)
}

// PublicSpotifyReads is PRO-161 / PRO-165 by user id.
type PublicSpotifyReads struct{ store PublicSpotifyStore }

// NewPublicSpotifyReads returns the use case.
func NewPublicSpotifyReads(store PublicSpotifyStore, _ Deps) *PublicSpotifyReads {
	return &PublicSpotifyReads{store: store}
}

// Run is the Spotify block of each member; members without Spotify are absent. One query.
func (u *PublicSpotifyReads) Run(ctx context.Context, userIDs []string) (map[string]PublicSpotify, error) {
	out := map[string]PublicSpotify{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.Accounts(ctx, userIDs, model.ProviderSpotify)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.UserID] = PublicSpotify{TopArtists: toArtists(r.TopArtists, model.SpotifyTopArtistsShown), Anthem: toAnthem(r.Anthem)}
	}
	return out, nil
}
