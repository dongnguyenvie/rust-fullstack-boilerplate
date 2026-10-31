package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

func (h *Handler) registerSpotifyTopTracks(api huma.API) {
	uc := biz.NewSpotifyTopTracks(h.Store, h.Deps)
	huma.Register(api, h.op(api, "spotifyTopTracks", http.MethodGet, "/connected-accounts/spotify/top-tracks", "Anthem candidates (PRO-162)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[SpotifyTracksOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			t, err := uc.Run(ctx, userID)
			return httpx.Wrap(SpotifyTracksOutput{Tracks: port.SpotifyTracksOf(t)}, err)
		})
}
