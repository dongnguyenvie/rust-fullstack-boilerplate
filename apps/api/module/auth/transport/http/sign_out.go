package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/auth/biz"
)

func (h *Handler) registerSignOut(api huma.API) {
	uc := biz.NewSignOut(h.Store, h.Deps)
	o := op("signOut", http.MethodPost, "/auth/sign-out", "Sign out this device")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, func(ctx context.Context, _ *struct{}) (*OkOutput, error) {
		m, err := principal(ctx)
		if err != nil {
			return nil, err
		}
		err = uc.Run(ctx, m.SessionID)
		return okOutput(err == nil, err)
	})
}
