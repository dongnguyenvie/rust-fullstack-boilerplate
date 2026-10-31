package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/admin/biz"
)

func (h *Handler) registerAdminSignOut(api huma.API) {
	uc := biz.NewSignOut(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSignOut", Method: http.MethodPost, Path: "/admin/auth/sign-out", Tags: []string{tagAuth},
		Summary: "End the current session", Security: middleware.AdminSecurity, Middlewares: h.signedIn(api),
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[OK], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(OK{OK: true}, uc.Run(ctx, a))
	})
}
