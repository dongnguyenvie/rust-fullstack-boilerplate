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
		NewMatch       *bool `json:"newMatch,omitempty"`
		NewMessage     *bool `json:"newMessage,omitempty"`
		SuperLike      *bool `json:"superLike,omitempty"`
		AccountUpdates *bool `json:"accountUpdates,omitempty"`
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
			p, err := uc.Run(ctx, id, biz.PreferencesPatch{
				NewMatch: b.NewMatch, NewMessage: b.NewMessage, SuperLike: b.SuperLike, AccountUpdates: b.AccountUpdates,
			})
			if err != nil {
				return nil, err
			}
			return preferencesOut(p), nil
		})
}
