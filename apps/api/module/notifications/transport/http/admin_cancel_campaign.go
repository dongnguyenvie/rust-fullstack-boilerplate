package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/module/notifications/biz"
)

func (h *Handler) registerAdminCancelCampaign(api huma.API) {
	uc := biz.NewCancelCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminCancelCampaign", http.MethodPost, "/admin/campaigns/{id}/cancel", "Cancel a draft, or send a scheduled campaign back to draft"),
		func(ctx context.Context, in *CampaignIDInput) (*AdminCampaignOutput, error) {
			actor, m, err := adminActor(ctx)
			if err != nil {
				return nil, err
			}
			return campaignOut(uc.Run(ctx, actor, in.ID, m))
		})
}
