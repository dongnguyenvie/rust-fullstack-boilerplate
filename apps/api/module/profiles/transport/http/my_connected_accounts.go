package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

// MyConnectedAccountsOutput is the body of myConnectedAccounts (Spotify only, PRO-170).
type MyConnectedAccountsOutput struct {
	Spotify *MySpotify `json:"spotify"`
}

func (h *Handler) registerMyConnectedAccounts(api huma.API) {
	uc := biz.NewMySpotify(h.Store, h.Deps)
	huma.Register(api, h.op(api, "myConnectedAccounts", http.MethodGet, "/connected-accounts", "The member's connected accounts (Spotify, PRO-160..166)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MyConnectedAccountsOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID)
			out := MyConnectedAccountsOutput{}
			if v != nil {
				s := mySpotifyOf(*v)
				out.Spotify = &s
			}
			return httpx.Wrap(out, err)
		})
}
