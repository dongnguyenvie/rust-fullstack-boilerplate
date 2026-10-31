package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerMe(api huma.API) {
	uc := biz.NewMyAccount(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "me", http.MethodGet, "/me", "My account and onboarding status", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			m, err := uc.Run(ctx, id)
			return httpx.Wrap(meBodyOf(m), err)
		})
}
