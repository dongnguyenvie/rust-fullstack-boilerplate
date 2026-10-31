package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/module/notifications/biz"
)

func (h *Handler) registerAdminCampaign(api huma.API) {
	uc := biz.NewGetCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminCampaign", http.MethodGet, "/admin/campaigns/{id}", "One campaign with its delivery stats"),
		func(ctx context.Context, in *CampaignIDInput) (*AdminCampaignOutput, error) {
			return campaignOut(uc.Run(ctx, in.ID))
		})
}
