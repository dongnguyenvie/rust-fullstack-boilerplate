package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/auth/biz"
	"api/module/auth/model"
)

func (h *Handler) registerVerifyPhoneOtp(api huma.API) {
	uc := biz.NewVerifyPhoneOtp(h.Store, h.Deps)
	o := op("verifyPhoneOtp", http.MethodPost, "/auth/phone-otp/verify", "Sign in with an SMS code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body VerifyOtpInput }) (*httpx.Output[SessionOutputBody], error) {
		b := in.Body
		p, err := uc.Run(ctx, b.ChallengeID, b.Code, signInContext(ctx, b.Consent, b.Device))
		return httpx.Wrap(sessionBodyOf(p), err)
	})
}
