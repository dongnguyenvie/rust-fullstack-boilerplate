package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/notifications/biz"
)

func (h *Handler) registerMarketingEmailConsent(api huma.API) {
	uc := biz.NewGetConsent(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "marketingEmailConsent", http.MethodGet, "/marketing-email-consent", "Marketing email consent"),
		func(ctx context.Context, _ *struct{}) (*MarketingEmailConsentOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			c, err := uc.Run(ctx, id)
			if err != nil {
				return nil, err
			}
			return consentOut(c), nil
		})
}
