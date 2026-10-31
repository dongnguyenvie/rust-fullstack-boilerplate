package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/notifications/biz"
)

func (h *Handler) registerNotificationPreferences(api huma.API) {
	uc := biz.NewGetPreferences(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "notificationPreferences", http.MethodGet, "/notification-preferences", "Push toggles per notification type"),
		func(ctx context.Context, _ *struct{}) (*NotificationPreferencesOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			p, err := uc.Run(ctx, id)
			if err != nil {
				return nil, err
			}
			return preferencesOut(p), nil
		})
}
