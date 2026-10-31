package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/notifications/biz"
)

// UpdateNotificationPreferencesInput is the input of updateNotificationPreferences: only the given toggles change.
type UpdateNotificationPreferencesInput struct {
	Body struct {
		NewMessage *bool `json:"newMessage,omitempty"`
	}
}

func (h *Handler) registerUpdateNotificationPreferences(api huma.API) {
	uc := biz.NewUpdatePreferences(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "updateNotificationPreferences", http.MethodPatch, "/notification-preferences", "Change push toggles"),
		func(ctx context.Context, in *UpdateNotificationPreferencesInput) (*NotificationPreferencesOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			p, err := uc.Run(ctx, id, biz.PreferencesPatch{NewMessage: b.NewMessage})
			if err != nil {
				return nil, err
			}
			return preferencesOut(p), nil
		})
}
