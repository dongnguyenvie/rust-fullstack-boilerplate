package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
)

// RequestEmailOtpInput asks for an email code.
type RequestEmailOtpInput struct {
	Email  string      `json:"email" maxLength:"320"`
	Locale enum.Locale `json:"locale,omitempty" enum:"en,vi" default:"en"`
}

// RequestOtpOutputBody is the issued challenge.
type RequestOtpOutputBody struct {
	Challenge OtpChallenge `json:"challenge"`
}

func (h *Handler) registerRequestEmailOtp(api huma.API) {
	uc := biz.NewRequestEmailOtp(h.Deps)
	o := op("requestEmailOtp", http.MethodPost, "/auth/email-otp", "Email a sign-in code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body RequestEmailOtpInput }) (*httpx.Output[RequestOtpOutputBody], error) {
		c, err := uc.Run(ctx, in.Body.Email, in.Body.Locale, ClientMeta(ctx).IP)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(RequestOtpOutputBody{Challenge: challengeOf(c)}, nil)
	})
}
