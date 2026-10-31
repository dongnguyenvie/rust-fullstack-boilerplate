package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/admin/biz"
)

type refreshBody struct {
	RefreshToken string `json:"refreshToken" minLength:"1"`
}

func (h *Handler) registerAdminRefresh(api huma.API) {
	uc := biz.NewRefresh(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminRefresh", Method: http.MethodPost, Path: "/admin/auth/refresh", Tags: []string{tagAuth},
		Summary:     "Rotate the refresh token (the session end does not move)",
		Middlewares: h.limit(api, "refresh", 30),
	}, func(ctx context.Context, in *struct{ Body refreshBody }) (*httpx.Output[Session], error) {
		s, err := uc.Run(ctx, in.Body.RefreshToken)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(sessionOf(s), nil)
	})
}
