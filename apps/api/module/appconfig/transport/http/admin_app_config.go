package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/appconfig/biz"
)

// AdminAppConfigOutput is the output of adminAppConfig and adminUpdateAppConfig.
type AdminAppConfigOutput struct {
	Body struct {
		AppConfig AppConfig `json:"appConfig"`
	}
}

func (h *Handler) registerAdminAppConfig(api huma.API) {
	uc := biz.NewCurrentAppConfig(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminAppConfig", Method: nethttp.MethodGet, Path: "/admin/app-config",
		Summary: "App settings", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity,
		Middlewares: h.adminMiddlewares(api),
	}, func(ctx context.Context, _ *struct{}) (*AdminAppConfigOutput, error) {
		c, err := uc.Run(ctx)
		if err != nil {
			return nil, err
		}
		out := &AdminAppConfigOutput{}
		out.Body.AppConfig = toConfig(c)
		return out, nil
	})
}
