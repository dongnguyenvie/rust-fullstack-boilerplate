package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/notifications/biz"
)

// AdminTestSendCampaignInput is the input of adminTestSendCampaign.
type AdminTestSendCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Locale enum.Locale `json:"locale" enum:"en,vi"`
	}
}

func (h *Handler) registerAdminTestSendCampaign(api huma.API) {
	uc := biz.NewTestSendCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminTestSendCampaign", http.MethodPost, "/admin/campaigns/{id}/test-send", "Send the campaign to the admin's own address"),
		func(ctx context.Context, in *AdminTestSendCampaignInput) (*OKOutput, error) {
			actor, m, err := adminActor(ctx)
			if err != nil {
				return nil, err
			}
			if err := uc.Run(ctx, actor, in.ID, string(in.Body.Locale), m); err != nil {
				return nil, err
			}
			return ok(), nil
		})
}
