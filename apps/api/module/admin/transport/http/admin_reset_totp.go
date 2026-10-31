package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

func (h *Handler) registerAdminResetTotp(api huma.API) {
	uc := biz.NewResetTotp(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminResetTotp", Method: http.MethodPost, Path: "/admin/accounts/{id}/reset-totp", Tags: []string{tagAccounts},
		Summary: "Reset the authenticator: the admin enrols again at the next sign-in (admin:write)", Security: middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAdminWrite),
	}, func(ctx context.Context, in *accountPath) (*httpx.Output[Account], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		acc, err := uc.Run(ctx, a, in.ID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(accountOf(acc), nil)
	})
}
