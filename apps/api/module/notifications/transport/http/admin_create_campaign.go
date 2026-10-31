package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/module/notifications/biz"
)

// AdminCreateCampaignInput is the input of adminCreateCampaign.
type AdminCreateCampaignInput struct{ Body CampaignContent }

func (h *Handler) registerAdminCreateCampaign(api huma.API) {
	uc := biz.NewCreateCampaign(h.Store, h.Deps)
	op := h.adminOp(api, "adminCreateCampaign", http.MethodPost, "/admin/campaigns", "Create a draft campaign")
	op.DefaultStatus = http.StatusCreated
	huma.Register(api, op, func(ctx context.Context, in *AdminCreateCampaignInput) (*AdminCampaignOutput, error) {
		actor, m, err := adminActor(ctx)
		if err != nil {
			return nil, err
		}
		return campaignOut(uc.Run(ctx, actor, in.Body.input(), m))
	})
}
