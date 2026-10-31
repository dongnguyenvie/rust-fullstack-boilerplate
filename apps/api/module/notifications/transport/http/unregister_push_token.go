package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/notifications/biz"
)

// UnregisterPushTokenInput is the input of unregisterPushToken.
type UnregisterPushTokenInput struct {
	Token string `query:"token" minLength:"1" maxLength:"300"`
}

func (h *Handler) registerUnregisterPushToken(api huma.API) {
	uc := biz.NewUnregisterPushToken(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "unregisterPushToken", http.MethodDelete, "/push-tokens", "Remove a push token"),
		func(ctx context.Context, in *UnregisterPushTokenInput) (*OKOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			if err := uc.Run(ctx, id, in.Token); err != nil {
				return nil, err
			}
			return ok(), nil
		})
}
