package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/auth/biz"
)

func (h *Handler) registerSignOutEverywhere(api huma.API) {
	uc := biz.NewSignOutEverywhere(h.Store, h.Deps)
	o := op("signOutEverywhere", http.MethodPost, "/auth/sign-out-everywhere", "Sign out every device")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, func(ctx context.Context, _ *struct{}) (*OkOutput, error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		err = uc.Run(ctx, id)
		return okOutput(err == nil, err)
	})
}
