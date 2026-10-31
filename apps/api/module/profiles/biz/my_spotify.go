package biz

import (
	"context"

	"api/module/profiles/model"
)

// MySpotifyStore is what the own-connection read needs from storage.
type MySpotifyStore interface {
	Account(ctx context.Context, userID, provider string) (*model.ConnectedAccount, error)
}

// MySpotify is the member's own Spotify connection.
type MySpotify struct{ store MySpotifyStore }

// NewMySpotify returns the use case.
func NewMySpotify(store MySpotifyStore, _ Deps) *MySpotify { return &MySpotify{store: store} }

// Run is the member's connection, or nil.
func (u *MySpotify) Run(ctx context.Context, userID string) (*MySpotifyView, error) {
	row, err := u.store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil || row == nil {
		return nil, err
	}
	return &MySpotifyView{
		DisplayName: row.DisplayName, TopArtists: toArtists(row.TopArtists, 0),
		Anthem: toAnthem(row.Anthem), ConnectedAt: row.CreatedAt,
	}, nil
}
