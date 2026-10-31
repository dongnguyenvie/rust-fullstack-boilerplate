package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/auth/biz"
)

// AcceptConsentInput is the versions accepted; only the current ones are accepted.
type AcceptConsentInput struct {
	TermsVersion   string `json:"termsVersion" maxLength:"32"`
	PrivacyVersion string `json:"privacyVersion" maxLength:"32"`
}

func (h *Handler) registerAcceptConsent(api huma.API) {
	uc := biz.NewAcceptConsent(h.Store, h.Deps)
	o := op("acceptConsent", http.MethodPost, "/auth/consent", "Accept the current Terms and Privacy")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body AcceptConsentInput }) (*OkOutput, error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		err = uc.Run(ctx, id,
			biz.ConsentVersions{TermsVersion: in.Body.TermsVersion, PrivacyVersion: in.Body.PrivacyVersion}, ClientMeta(ctx))
		return okOutput(err == nil, err)
	})
}
