package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/module/profiles/model"
)

// RefreshStaleSpotifyStore is what the refresh sweep needs from storage.
type RefreshStaleSpotifyStore interface {
	SpotifyAccountStore
	StaleAccounts(ctx context.Context, provider string, before time.Time, limit int) ([]model.ConnectedAccount, error)
}

// RefreshStaleSpotify is PRO-163: one bounded batch re-reads the top artists of accounts not
// refreshed for 7 days.
type RefreshStaleSpotify struct {
	store   RefreshStaleSpotifyStore
	session spotifySession
	d       Deps
}

// NewRefreshStaleSpotify returns the use case.
func NewRefreshStaleSpotify(store RefreshStaleSpotifyStore, d Deps) *RefreshStaleSpotify {
	return &RefreshStaleSpotify{store: store, session: spotifySession{store: store, d: d}, d: d}
}

// Run refreshes one batch of stale accounts; a failing account is logged and skipped.
func (u *RefreshStaleSpotify) Run(ctx context.Context) error {
	rows, err := u.store.StaleAccounts(ctx, model.ProviderSpotify, u.d.Clock.Now().Add(-model.SpotifyRefreshAfter), model.SpotifyRefreshBatch)
	if err != nil {
		return err
	}
	for _, row := range rows {
		if err := u.refresh(ctx, row); err != nil {
			u.d.Log.WarnContext(ctx, "profiles: spotify refresh failed", "userId", row.UserID, "err", err)
		}
	}
	return nil
}

func (u *RefreshStaleSpotify) refresh(ctx context.Context, row model.ConnectedAccount) error {
	token, err := u.session.fresh(ctx, row)
	if err != nil || token == "" {
		return err
	}
	artists, err := u.d.Spotify.TopArtists(ctx, token, model.SpotifyTopArtistsStored)
	if err != nil {
		return err
	}
	raw, err := json.Marshal(artists)
	if err != nil {
		return err
	}
	now := u.d.Clock.Now()
	return u.store.UpdateAccount(ctx, row.ID, map[string]any{"top_artists": json.RawMessage(raw), "refreshed_at": now, "updated_at": now})
}
