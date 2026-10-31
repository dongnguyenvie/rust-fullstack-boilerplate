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

type accountsOutput struct {
	Accounts []Account `json:"accounts"`
}

func (h *Handler) registerAdminAccounts(api huma.API) {
	uc := biz.NewListAccounts(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminAccounts", Method: http.MethodGet, Path: "/admin/accounts", Tags: []string{tagAccounts},
		Summary: "List staff accounts (admin:write)", Security: middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAdminWrite),
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[accountsOutput], error) {
		list, err := uc.Run(ctx)
		if err != nil {
			return nil, err
		}
		out := make([]Account, len(list))
		for i, a := range list {
			out[i] = accountOf(a)
		}
		return httpx.Wrap(accountsOutput{Accounts: out}, nil)
	})
}
