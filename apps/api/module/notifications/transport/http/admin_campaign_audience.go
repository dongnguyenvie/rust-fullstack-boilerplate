package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/notifications/biz"
)

// AdminCampaignAudienceInput is the input of adminCampaignAudience.
type AdminCampaignAudienceInput struct {
	Segment enum.CampaignSegment `query:"segment" enum:"ALL_OPTED_IN,INACTIVE_14_DAYS,INACTIVE_30_DAYS,ONBOARDING_UNFINISHED"`
}

// AdminCampaignAudienceOutput is the output of adminCampaignAudience (MKT-8): members the segment would reach right now.
type AdminCampaignAudienceOutput struct {
	Body struct {
		Count int `json:"count"`
	}
}

func (h *Handler) registerAdminCampaignAudience(api huma.API) {
	uc := biz.NewAudienceSize(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminCampaignAudience", http.MethodGet, "/admin/campaign-audiences", "Members a segment would reach now"),
		func(ctx context.Context, in *AdminCampaignAudienceInput) (*AdminCampaignAudienceOutput, error) {
			n, err := uc.Run(ctx, in.Segment)
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignAudienceOutput{}
			out.Body.Count = n
			return out, nil
		})
}
