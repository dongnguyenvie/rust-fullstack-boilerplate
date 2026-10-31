package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

// DisconnectSpotifyOutput is the body of disconnectSpotify.
type DisconnectSpotifyOutput struct {
	OK bool `json:"ok"`
}

func (h *Handler) registerDisconnectSpotify(api huma.API) {
	uc := biz.NewDisconnectSpotify(h.Store, h.Deps)
	huma.Register(api, h.op(api, "disconnectSpotify", http.MethodDelete, "/connected-accounts/spotify", "Removes the connection and everything cached from it (PRO-164)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[DisconnectSpotifyOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			return httpx.Wrap(DisconnectSpotifyOutput{OK: true}, uc.Run(ctx, userID))
		})
}
