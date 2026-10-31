package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/module/notifications/biz"
)

// AdminUpdateCampaignInput is the input of adminUpdateCampaign: the whole content is sent again; only a draft can change.
type AdminUpdateCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body CampaignContent
}

func (h *Handler) registerAdminUpdateCampaign(api huma.API) {
	uc := biz.NewUpdateCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminUpdateCampaign", http.MethodPut, "/admin/campaigns/{id}", "Change a draft campaign"),
		func(ctx context.Context, in *AdminUpdateCampaignInput) (*AdminCampaignOutput, error) {
			actor, m, err := adminActor(ctx)
			if err != nil {
				return nil, err
			}
			return campaignOut(uc.Run(ctx, actor, in.ID, in.Body.input(), m))
		})
}
