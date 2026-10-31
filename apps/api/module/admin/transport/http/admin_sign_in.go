package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/admin/biz"
)

type signInBody struct {
	Email    string `json:"email" format:"email" maxLength:"254"`
	Password string `json:"password" minLength:"1" maxLength:"256"`
}

// SignInResult is step 1 of the sign-in.
type SignInResult struct {
	TotpRequired      bool   `json:"totpRequired" doc:"Always true: TOTP is mandatory (ACC-82)"`
	TotpSetupRequired bool   `json:"totpSetupRequired" doc:"No authenticator yet: call totp/setup then totp/confirm"`
	MustChange        bool   `json:"mustChangePassword"`
	ChallengeID       string `json:"challengeId" doc:"Five-minute token for the TOTP steps"`
}

func (h *Handler) registerAdminSignIn(api huma.API) {
	uc := biz.NewSignIn(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSignIn", Method: http.MethodPost, Path: "/admin/auth/sign-in", Tags: []string{tagAuth},
		Summary:     "Staff sign-in, step 1: email and password",
		Description: "Returns a five-minute challenge for the TOTP step (or for enrolment on the first sign-in).",
		Middlewares: h.limit(api, "sign-in", 10),
	}, func(ctx context.Context, in *struct{ Body signInBody }) (*httpx.Output[SignInResult], error) {
		r, err := uc.Run(ctx, in.Body.Email, in.Body.Password)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(SignInResult{
			TotpRequired: r.TotpRequired, TotpSetupRequired: r.TotpSetupRequired,
			MustChange: r.MustChange, ChallengeID: r.ChallengeID,
		}, nil)
	})
}
