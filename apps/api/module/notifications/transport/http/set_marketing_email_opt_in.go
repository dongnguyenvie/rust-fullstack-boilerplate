package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/notifications/biz"
)

// SetMarketingEmailOptInInput is the input of setMarketingEmailOptIn.
type SetMarketingEmailOptInInput struct {
	Body struct {
		OptIn  bool                        `json:"optIn"`
		Source enum.MarketingConsentSource `json:"source" enum:"SETTINGS,ONBOARDING"`
	}
}

func (h *Handler) registerSetMarketingEmailOptIn(api huma.API) {
	uc := biz.NewSetConsent(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "setMarketingEmailOptIn", http.MethodPut, "/marketing-email-consent", "Opt in or out of marketing email"),
		func(ctx context.Context, in *SetMarketingEmailOptInInput) (*MarketingEmailConsentOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			c, err := uc.Run(ctx, id, in.Body.OptIn, in.Body.Source, meta(ctx))
			if err != nil {
				return nil, err
			}
			return consentOut(c), nil
		})
}
