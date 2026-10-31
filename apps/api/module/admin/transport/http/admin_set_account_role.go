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

type setRoleBody struct {
	Role enum.RoleName `json:"role" enum:"moderator,admin"`
}

// setRoleInput declares the id path parameter itself: huma does not read path parameters promoted
// from an embedded unexported struct, so the document would lack them.
type setRoleInput struct {
	ID   string `path:"id" format:"uuid"`
	Body setRoleBody
}

func (h *Handler) registerAdminSetAccountRole(api huma.API) {
	uc := biz.NewSetAccountRole(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSetAccountRole", Method: http.MethodPut, Path: "/admin/accounts/{id}/role", Tags: []string{tagAccounts},
		Summary:     "Change a role (admin:write); nobody changes their own, the last admin stays an admin",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAdminWrite),
	}, func(ctx context.Context, in *setRoleInput) (*httpx.Output[Account], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		acc, err := uc.Run(ctx, a, in.ID, in.Body.Role)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(accountOf(acc), nil)
	})
}
