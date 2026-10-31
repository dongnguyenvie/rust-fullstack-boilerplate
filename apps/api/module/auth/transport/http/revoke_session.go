package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/auth/biz"
)

func (h *Handler) registerRevokeSession(api huma.API) {
	uc := biz.NewRevokeSession(h.Store, h.Deps)
	o := op("revokeSession", http.MethodDelete, "/auth/sessions/{id}", "Sign out one of my devices")
	o.Middlewares, o.Security = h.member(api, true), middleware.MemberSecurity
	huma.Register(api, o, func(ctx context.Context, in *struct {
		ID string `path:"id"`
	}) (*OkOutput, error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		ok, err := uc.Run(ctx, id, in.ID)
		return okOutput(ok, err)
	})
}
