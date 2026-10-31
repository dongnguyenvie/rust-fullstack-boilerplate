package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/notifications/biz"
)

// RegisterPushTokenInput is the input of registerPushToken (NTF-7: after sign-in and once the OS permission is granted).
type RegisterPushTokenInput struct {
	Body struct {
		Token    string              `json:"token" minLength:"1" maxLength:"300" doc:"Expo push token"`
		DeviceID string              `json:"deviceId" minLength:"1" maxLength:"200"`
		Platform enum.DevicePlatform `json:"platform" enum:"IOS,ANDROID,WEB"`
	}
}

func (h *Handler) registerRegisterPushToken(api huma.API) {
	uc := biz.NewRegisterPushToken(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "registerPushToken", http.MethodPost, "/push-tokens", "Register this device's push token"),
		func(ctx context.Context, in *RegisterPushTokenInput) (*OKOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			if err := uc.Run(ctx, id, b.Token, b.DeviceID, b.Platform); err != nil {
				return nil, err
			}
			return ok(), nil
		})
}
