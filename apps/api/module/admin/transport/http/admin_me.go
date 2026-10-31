package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/admin/biz"
)

type meOutput struct {
	Admin Me `json:"admin"`
}

func (h *Handler) registerAdminMe(api huma.API) {
	uc := biz.NewGetMe(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminMe", Method: http.MethodGet, Path: "/admin/me", Tags: []string{tagAuth},
		Summary:     "Role and permissions for the UI; the server checks every call regardless",
		Security:    middleware.AdminSecurity,
		Middlewares: h.signedIn(api),
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[meOutput], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		me, err := uc.Run(ctx, a.AdminID)
		return httpx.Wrap(meOutput{Admin: meOf(me)}, err)
	})
}
