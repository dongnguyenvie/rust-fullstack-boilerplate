package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

func (h *Handler) registerPauseProfile(api huma.API) {
	uc := biz.NewPauseProfile(h.Store, h.Deps)
	huma.Register(api, h.op(api, "pauseProfile", http.MethodPost, "/profile/pause", "PRO-60..62: hidden from decks and likes-you; matches and chats keep working"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MyProfileOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID)
			return httpx.Wrap(myProfileOutputOf(v), err)
		})
}
