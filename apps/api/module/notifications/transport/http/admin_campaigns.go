package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/paging"
	"api/module/notifications/biz"
)

// AdminCampaignsInput is the input of adminCampaigns.
type AdminCampaignsInput struct{ paging.Input }

// AdminCampaignsOutput is the output of adminCampaigns.
type AdminCampaignsOutput struct {
	Body paging.Page[Campaign]
}

func (h *Handler) registerAdminCampaigns(api huma.API) {
	uc := biz.NewListCampaigns(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminCampaigns", http.MethodGet, "/admin/campaigns", "Campaigns, newest first"),
		func(ctx context.Context, in *AdminCampaignsInput) (*AdminCampaignsOutput, error) {
			page, err := uc.Run(ctx, in.Input)
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignsOutput{}
			out.Body.PageInfo = page.PageInfo
			out.Body.Data = make([]Campaign, len(page.Data))
			for i, c := range page.Data {
				out.Body.Data[i] = campaignOf(c)
			}
			return out, nil
		})
}
