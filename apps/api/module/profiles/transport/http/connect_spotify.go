package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/profiles/biz"
)

// ConnectSpotifyInput names the app the callback sends the member back to.
type ConnectSpotifyInput struct {
	Client enum.OAuthClient `json:"client" enum:"MOBILE,WEB"`
}

// ConnectSpotifyOutput is the authorize URL to open in a browser.
type ConnectSpotifyOutput struct {
	URL string `json:"url"`
}

func (h *Handler) registerConnectSpotify(api huma.API) {
	uc := biz.NewConnectSpotify(h.Deps)
	huma.Register(api, h.op(api, "connectSpotify", http.MethodPost, "/connected-accounts/spotify", "Authorize URL to open in a browser; the API's callback finishes the connection (PRO-160)"),
		func(ctx context.Context, in *struct{ Body ConnectSpotifyInput }) (*httpx.Output[ConnectSpotifyOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			u, err := uc.Run(ctx, userID, in.Body.Client)
			return httpx.Wrap(ConnectSpotifyOutput{URL: u}, err)
		})
}
