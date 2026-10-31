package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// ModerateUserInput is a sanction taken from the user page (moderation.md Actions).
type ModerateUserInput struct {
	UserID string `path:"userId" format:"uuid"`
	Body   struct {
		Type   enum.ModerationActionType `json:"type" enum:"WARN,SUSPEND,BAN,RESTORE"`
		Reason string                    `json:"reason" maxLength:"64" doc:"Reason key (MOD-16)"`
		Note   string                    `json:"note" maxLength:"2000" doc:"At least 10 characters, internal (MOD-16)"`
		Days   int                       `json:"days,omitempty" doc:"Suspension length, 1 to 90 days"`
	}
}

// ActionOutput is the body of adminModerateUser.
type ActionOutput struct {
	Action Action `json:"action"`
}

func (h *Handler) registerAdminModerateUser(api huma.API) {
	uc := biz.NewAct(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminModerateUser", post, "/admin/moderation/users/{userId}/actions", "Warn, suspend, ban, or restore; the permission depends on the type (MOD-34)"),
		func(ctx context.Context, in *ModerateUserInput) (*httpx.Output[ActionOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if err := grants(ctx, sanctionPermission[in.Body.Type]); err != nil {
				return nil, err
			}
			a, err := uc.Run(ctx, id, biz.ActInput{UserID: in.UserID, Type: in.Body.Type, Reason: in.Body.Reason, Note: in.Body.Note, Days: in.Body.Days}, nil)
			return httpx.Wrap(ActionOutput{Action: actionOf(a)}, err)
		})
}
