package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/notifications/biz"
)

// AdminCampaignPreviewInput is the input of adminCampaignPreview.
type AdminCampaignPreviewInput struct {
	ID     string      `path:"id" format:"uuid"`
	Locale enum.Locale `query:"locale" enum:"en,vi" default:"en"`
}

// AdminCampaignPreviewOutput is the rendered email in one locale (MKT-13).
type AdminCampaignPreviewOutput struct {
	Body struct {
		Subject string `json:"subject"`
		HTML    string `json:"html"`
	}
}

func (h *Handler) registerAdminCampaignPreview(api huma.API) {
	uc := biz.NewPreviewCampaign(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminCampaignPreview", http.MethodGet, "/admin/campaigns/{id}/preview", "Rendered email of a campaign"),
		func(ctx context.Context, in *AdminCampaignPreviewInput) (*AdminCampaignPreviewOutput, error) {
			p, err := uc.Run(ctx, in.ID, string(in.Locale))
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignPreviewOutput{}
			out.Body.Subject, out.Body.HTML = p.Subject, p.HTML
			return out, nil
		})
}
