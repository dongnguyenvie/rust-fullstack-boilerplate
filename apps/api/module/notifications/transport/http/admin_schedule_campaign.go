package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/module/notifications/biz"
)

// AdminScheduleCampaignInput is the input of adminScheduleCampaign.
type AdminScheduleCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		ScheduledAt time.Time `json:"scheduledAt"`
	}
}

func (h *Handler) registerAdminScheduleCampaign(api huma.API) {
	uc := biz.NewScheduleCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminScheduleCampaign", http.MethodPost, "/admin/campaigns/{id}/schedule", "Schedule a draft campaign"),
		func(ctx context.Context, in *AdminScheduleCampaignInput) (*AdminCampaignOutput, error) {
			actor, m, err := adminActor(ctx)
			if err != nil {
				return nil, err
			}
			return campaignOut(uc.Run(ctx, actor, in.ID, in.Body.ScheduledAt, m))
		})
}
