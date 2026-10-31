package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/admin/biz"
)

type changePasswordBody struct {
	CurrentPassword string `json:"currentPassword" minLength:"1" maxLength:"256"`
	NewPassword     string `json:"newPassword" minLength:"12" maxLength:"256"`
}

func (h *Handler) registerAdminChangePassword(api huma.API) {
	uc := biz.NewChangePassword(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminChangePassword", Method: http.MethodPost, Path: "/admin/auth/change-password", Tags: []string{tagAuth},
		Summary:     "Change the password; ends every other session",
		Security:    middleware.AdminSecurity,
		Middlewares: h.signedIn(api),
	}, func(ctx context.Context, in *struct{ Body changePasswordBody }) (*httpx.Output[OK], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(OK{OK: true}, uc.Run(ctx, a, in.Body.CurrentPassword, in.Body.NewPassword))
	})
}
