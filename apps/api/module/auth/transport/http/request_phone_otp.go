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

// RequestPhoneOtpInput asks for an SMS code. Phone is international (`+84 912 345 678`) or
// national digits with country (ISO 3166-1 alpha-2 of the picked country).
type RequestPhoneOtpInput struct {
	Phone   string      `json:"phone" maxLength:"32"`
	Country string      `json:"country,omitempty" minLength:"2" maxLength:"2"`
	Locale  enum.Locale `json:"locale,omitempty" enum:"en,vi" default:"en"`
}

// RequestPhoneOtpOutputBody is the challenge and the number the code went to, in E.164 (ACC-152).
type RequestPhoneOtpOutputBody struct {
	Challenge OtpChallenge `json:"challenge"`
	Phone     string       `json:"phone"`
}

func (h *Handler) registerRequestPhoneOtp(api huma.API) {
	parse, request := biz.NewParsePhone(h.Deps), biz.NewRequestPhoneOtp(h.Deps)
	o := op("requestPhoneOtp", http.MethodPost, "/auth/phone-otp", "Text a sign-in code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body RequestPhoneOtpInput }) (*httpx.Output[RequestPhoneOtpOutputBody], error) {
		phone, err := parse.Run(in.Body.Phone, in.Body.Country)
		if err != nil {
			return nil, err
		}
		c, err := request.Run(ctx, phone, in.Body.Locale, ClientMeta(ctx).IP)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(RequestPhoneOtpOutputBody{Challenge: challengeOf(c), Phone: phone.E164}, nil)
	})
}
