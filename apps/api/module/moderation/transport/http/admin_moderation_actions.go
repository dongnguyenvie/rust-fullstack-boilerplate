package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// ActionsOutput is the body of adminModerationActions.
type ActionsOutput struct {
	Actions []Action `json:"actions"`
}

func (h *Handler) registerAdminModerationActions(api huma.API) {
	uc := biz.NewModerationActions(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminModerationActions", get, "/admin/moderation/users/{userId}/actions", "A member's action history, newest first", enum.PermissionKeyUserRead),
		func(ctx context.Context, in *userPath) (*httpx.Output[ActionsOutput], error) {
			a, err := uc.Run(ctx, in.UserID)
			return httpx.Wrap(ActionsOutput{Actions: listOf(a, actionOf)}, err)
		})
}
