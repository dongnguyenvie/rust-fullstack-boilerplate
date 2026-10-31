package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/middleware"
	"api/module/notifications/biz"
)

// UnsubscribeMarketingEmailInput is the input of unsubscribeMarketingEmail (no session: the signed token is the authority, MKT-16).
type UnsubscribeMarketingEmailInput struct {
	Body struct {
		Token string `json:"token" minLength:"1" maxLength:"200"`
	}
}

func (h *Handler) registerUnsubscribeMarketingEmail(api huma.API) {
	uc := biz.NewUnsubscribe(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "unsubscribeMarketingEmail", Method: http.MethodPost, Path: "/marketing-email-unsubscriptions",
		Summary: "Unsubscribe with the signed link token (public)", Tags: []string{tag},
		Middlewares: huma.Middlewares{middleware.RateLimit(api, h.RateLimit, middleware.RateRule{
			Key: "marketing.unsubscribe", Rule: ratelimit.Rule{Limit: 30, Window: time.Hour},
		})},
	}, func(ctx context.Context, in *UnsubscribeMarketingEmailInput) (*OKOutput, error) {
		if err := uc.Run(ctx, in.Body.Token, enum.MarketingConsentSourceUnsubscribeLink, meta(ctx)); err != nil {
			return nil, err
		}
		return ok(), nil
	})
}
