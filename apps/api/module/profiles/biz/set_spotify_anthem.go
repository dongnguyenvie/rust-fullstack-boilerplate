package biz

import (
	"context"
	"encoding/json"
	"errors"

	"api/common/apperror"
	"api/module/profiles/model"
)

// SetSpotifyAnthemStore is what the anthem update needs from storage.
type SetSpotifyAnthemStore interface {
	SpotifyAccountStore
}

// SetSpotifyAnthem is PRO-162: the track is read from Spotify so only real ids are stored.
type SetSpotifyAnthem struct {
	store   SetSpotifyAnthemStore
	session spotifySession
	d       Deps
	view    *MySpotify
}

// NewSetSpotifyAnthem returns the use case.
func NewSetSpotifyAnthem(store SetSpotifyAnthemStore, d Deps) *SetSpotifyAnthem {
	return &SetSpotifyAnthem{store: store, session: spotifySession{store: store, d: d}, d: d, view: NewMySpotify(store, d)}
}

// Run sets the anthem; a nil or empty trackID clears it.
func (u *SetSpotifyAnthem) Run(ctx context.Context, userID string, trackID *string) (MySpotifyView, error) {
	token, err := u.session.accessToken(ctx, userID)
	if err != nil {
		return MySpotifyView{}, err
	}
	var anthem json.RawMessage
	if trackID != nil && *trackID != "" {
		track, err := u.d.Spotify.Track(ctx, token, *trackID)
		if err != nil {
			return MySpotifyView{}, u.session.unavailable(ctx, err)
		}
		if track == nil {
			return MySpotifyView{}, model.ErrNotFound.WithDetails(apperror.FieldError{Location: "trackId"})
		}
		if anthem, err = json.Marshal(track); err != nil {
			return MySpotifyView{}, err
		}
	}
	row, err := u.store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil {
		return MySpotifyView{}, err
	}
	if row == nil {
		return MySpotifyView{}, model.ErrSpotifyNotConnected
	}
	var value any
	if anthem != nil {
		value = anthem
	}
	if err := u.store.UpdateAccount(ctx, row.ID, map[string]any{"anthem": value, "updated_at": u.d.Clock.Now()}); err != nil {
		return MySpotifyView{}, err
	}
	my, err := u.view.Run(ctx, userID)
	if err != nil || my == nil {
		return MySpotifyView{}, errors.Join(err, model.ErrSpotifyNotConnected)
	}
	return *my, nil
}
