package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/admin/biz"
)

func (h *Handler) registerAdminVerifyTotp(api huma.API) {
	uc := biz.NewVerifyTotp(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminVerifyTotp", Method: http.MethodPost, Path: "/admin/auth/totp/verify", Tags: []string{tagAuth},
		Summary:     "Staff sign-in, step 2: authenticator or recovery code",
		Middlewares: h.limit(api, "verify-totp", 10),
	}, func(ctx context.Context, in *struct{ Body codeBody }) (*httpx.Output[Session], error) {
		s, err := uc.Run(ctx, in.Body.ChallengeID, in.Body.Code)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(sessionOf(s), nil)
	})
}
