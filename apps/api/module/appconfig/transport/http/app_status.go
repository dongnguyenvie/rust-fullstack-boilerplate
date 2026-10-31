package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/appconfig/biz"
)

// AppStatusInput is the input of appStatus.
type AppStatusInput struct {
	Platform enum.DevicePlatform `query:"platform" enum:"IOS,ANDROID,WEB"`
	Version  string              `query:"version" maxLength:"32" doc:"Build version, major.minor.patch"`
}

// AppStatusOutput is the output of appStatus.
type AppStatusOutput struct {
	Body struct {
		ForceUpdate bool        `json:"forceUpdate" doc:"The client is below the minimum version: block everything with an update screen (APP-22)"`
		SoftUpdate  bool        `json:"softUpdate" doc:"Below the latest version but still supported: dismissible banner (APP-23)"`
		Maintenance Maintenance `json:"maintenance"`
		StoreURL    *string     `json:"storeUrl"`
	}
}

func (h *Handler) registerAppStatus(api huma.API) {
	uc := biz.NewAppStatus(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "appStatus", Method: nethttp.MethodGet, Path: "/app/status",
		Summary: "Update and maintenance status of a client build (public)", Tags: []string{"appconfig"},
	}, func(ctx context.Context, in *AppStatusInput) (*AppStatusOutput, error) {
		st, err := uc.Run(ctx, in.Platform, in.Version)
		if err != nil {
			return nil, err
		}
		out := &AppStatusOutput{}
		out.Body.ForceUpdate, out.Body.SoftUpdate, out.Body.StoreURL = st.ForceUpdate, st.SoftUpdate, st.StoreURL
		out.Body.Maintenance = toMaintenance(st.Maintenance)
		return out, nil
	})
}
