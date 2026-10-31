package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

type searchTracksQuery struct {
	Query string `query:"query" minLength:"1" maxLength:"100" required:"true"`
}

func (h *Handler) registerSearchSpotifyTracks(api huma.API) {
	uc := biz.NewSearchSpotifyTracks(h.Store, h.Deps)
	huma.Register(api, h.op(api, "searchSpotifyTracks", http.MethodGet, "/connected-accounts/spotify/tracks", "Searches Spotify tracks for the anthem"),
		func(ctx context.Context, in *searchTracksQuery) (*httpx.Output[SpotifyTracksOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			t, err := uc.Run(ctx, userID, in.Query)
			return httpx.Wrap(SpotifyTracksOutput{Tracks: port.SpotifyTracksOf(t)}, err)
		})
}
