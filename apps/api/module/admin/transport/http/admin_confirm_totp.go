package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/admin/biz"
)

func (h *Handler) registerAdminConfirmTotp(api huma.API) {
	uc := biz.NewTotpConfirm(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminConfirmTotp", Method: http.MethodPost, Path: "/admin/auth/totp/confirm", Tags: []string{tagAuth},
		Summary:     "First sign-in: confirms the authenticator",
		Description: "Returns the session and the recovery codes (shown once).",
		Middlewares: h.limit(api, "totp-confirm", 10),
	}, func(ctx context.Context, in *struct{ Body codeBody }) (*httpx.Output[Session], error) {
		s, err := uc.Run(ctx, in.Body.ChallengeID, in.Body.Code)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(sessionOf(s), nil)
	})
}
