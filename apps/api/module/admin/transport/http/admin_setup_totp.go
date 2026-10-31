package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/admin/biz"
)

// TotpSetup is the secret of a new authenticator.
type TotpSetup struct {
	OtpauthURI string `json:"otpauthUri"`
	Secret     string `json:"secret"`
}

func (h *Handler) registerAdminSetupTotp(api huma.API) {
	uc := biz.NewTotpSetup(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSetupTotp", Method: http.MethodPost, Path: "/admin/auth/totp/setup", Tags: []string{tagAuth},
		Summary:     "First sign-in: the otpauth URI to scan",
		Middlewares: h.limit(api, "totp-setup", 10),
	}, func(ctx context.Context, in *struct{ Body challengeBody }) (*httpx.Output[TotpSetup], error) {
		s, err := uc.Run(ctx, in.Body.ChallengeID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(TotpSetup{OtpauthURI: s.OtpauthURI, Secret: s.Secret}, nil)
	})
}
