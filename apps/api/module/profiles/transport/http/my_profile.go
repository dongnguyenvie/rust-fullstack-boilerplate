package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

func (h *Handler) registerMyProfile(api huma.API) {
	uc := biz.NewMyProfile(h.Store, h.Deps)
	huma.Register(api, h.op(api, "myProfile", http.MethodGet, "/profile", "The signed-in member's own profile"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MyProfileOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID)
			return httpx.Wrap(myProfileOutputOf(v), err)
		})
}
