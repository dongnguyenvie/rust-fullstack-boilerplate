package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/auth/biz"
	"api/module/auth/model"
)

// RefreshSessionInput rotates the refresh token of the device.
type RefreshSessionInput struct {
	RefreshToken string `json:"refreshToken"`
	DeviceID     string `json:"deviceId" format:"uuid"`
}

func (h *Handler) registerRefreshSession(api huma.API) {
	uc := biz.NewRefreshSession(h.Store, h.Deps)
	o := op("refreshSession", http.MethodPost, "/auth/sessions/refresh", "Rotate the refresh token")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRefreshRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body RefreshSessionInput }) (*httpx.Output[SessionOutputBody], error) {
		p, err := uc.Run(ctx, in.Body.RefreshToken, in.Body.DeviceID, ClientMeta(ctx))
		return httpx.Wrap(sessionBodyOf(p), err)
	})
}
