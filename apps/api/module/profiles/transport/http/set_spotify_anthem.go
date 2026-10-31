package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

// SetSpotifyAnthemInput picks the anthem; null clears it.
type SetSpotifyAnthemInput struct {
	TrackID *string `json:"trackId,omitempty" nullable:"true" maxLength:"64"`
}

// SpotifyOutput is the body of setSpotifyAnthem.
type SpotifyOutput struct {
	Spotify MySpotify `json:"spotify"`
}

func (h *Handler) registerSetSpotifyAnthem(api huma.API) {
	uc := biz.NewSetSpotifyAnthem(h.Store, h.Deps)
	huma.Register(api, h.op(api, "setSpotifyAnthem", http.MethodPut, "/connected-accounts/spotify/anthem", "Sets or clears the anthem (PRO-162)"),
		func(ctx context.Context, in *struct{ Body SetSpotifyAnthemInput }) (*httpx.Output[SpotifyOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID, in.Body.TrackID)
			return httpx.Wrap(SpotifyOutput{Spotify: mySpotifyOf(v)}, err)
		})
}
