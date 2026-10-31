package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
)

func (h *Handler) registerMyDiscoverySettings(api huma.API) {
	uc := biz.NewMyDiscoverySettings(h.Store, h.Deps)
	huma.Register(api, h.op(api, "myDiscoverySettings", http.MethodGet, "/discovery-settings", "The member's discovery settings (PRO-50..53)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[DiscoverySettingsOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID)
			return httpx.Wrap(discoverySettingsOutputOf(v), err)
		})
}
