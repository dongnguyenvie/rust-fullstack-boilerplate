package http

import (
	"context"
	nethttp "net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/appconfig/biz"
)

// AdminUpdateAppConfigBody changes the settings; an omitted field is left as is, an explicit null clears it.
type AdminUpdateAppConfigBody struct {
	MinVersionIos        Opt[string]    `json:"minVersionIos,omitempty" doc:"major.minor.patch"`
	MinVersionAndroid    Opt[string]    `json:"minVersionAndroid,omitempty"`
	LatestVersionIos     Opt[string]    `json:"latestVersionIos,omitempty"`
	LatestVersionAndroid Opt[string]    `json:"latestVersionAndroid,omitempty"`
	StoreURLIos          Opt[string]    `json:"storeUrlIos,omitempty"`
	StoreURLAndroid      Opt[string]    `json:"storeUrlAndroid,omitempty"`
	MaintenanceEnabled   Opt[bool]      `json:"maintenanceEnabled,omitempty"`
	MaintenanceMessageEn Opt[string]    `json:"maintenanceMessageEn,omitempty"`
	MaintenanceMessageVi Opt[string]    `json:"maintenanceMessageVi,omitempty"`
	MaintenanceEndsAt    Opt[time.Time] `json:"maintenanceEndsAt,omitempty"`
}

// AdminUpdateAppConfigInput is the input of adminUpdateAppConfig.
type AdminUpdateAppConfigInput struct {
	Body AdminUpdateAppConfigBody
}

func (h *Handler) registerAdminUpdateAppConfig(api huma.API) {
	uc := biz.NewUpdateAppConfig(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminUpdateAppConfig", Method: nethttp.MethodPatch, Path: "/admin/app-config",
		Summary: "Change app settings", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity,
		Middlewares: h.adminMiddlewares(api),
	}, func(ctx context.Context, in *AdminUpdateAppConfigInput) (*AdminAppConfigOutput, error) {
		actor, meta, err := adminMeta(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		c, err := uc.Run(ctx, actor, biz.UpdateInput{
			MinVersionIos: b.MinVersionIos.Patch, MinVersionAndroid: b.MinVersionAndroid.Patch,
			LatestVersionIos: b.LatestVersionIos.Patch, LatestVersionAndroid: b.LatestVersionAndroid.Patch,
			StoreURLIos: b.StoreURLIos.Patch, StoreURLAndroid: b.StoreURLAndroid.Patch,
			MaintenanceEnabled: b.MaintenanceEnabled.Patch, MaintenanceMessageEn: b.MaintenanceMessageEn.Patch,
			MaintenanceMessageVi: b.MaintenanceMessageVi.Patch, MaintenanceEndsAt: b.MaintenanceEndsAt.Patch,
		}, meta)
		if err != nil {
			return nil, err
		}
		out := &AdminAppConfigOutput{}
		out.Body.AppConfig = toConfig(c)
		return out, nil
	})
}
