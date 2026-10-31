package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
)

func (h *Handler) registerAdminSupportRequest(api huma.API) {
	uc := biz.NewGetRequest(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSupportRequest", Method: http.MethodGet, Path: "/admin/support-requests/{id}",
		Summary: "One support request", Tags: []string{adminTag},
		Security: middleware.AdminSecurity, Middlewares: h.admin(api, enum.PermissionKeySupportRead),
	}, func(ctx context.Context, in *requestPath) (*httpx.Output[AdminSupportRequestOutputBody], error) {
		r, err := uc.Run(ctx, in.ID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(AdminSupportRequestOutputBody{Request: requestOf(r)}, nil)
	})
}
