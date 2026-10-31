package http

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// Notice is a warning or cleared-content notice the member has not acknowledged (MOD-33).
type Notice struct {
	ID        string                    `json:"id"`
	Type      enum.ModerationActionType `json:"type" enum:"WARN,CLEAR_CONTENT"`
	Field     *enum.ClearableField      `json:"field" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
	CreatedAt time.Time                 `json:"createdAt"`
}

func noticeOf(n biz.Notice) Notice {
	return Notice{ID: n.ID, Type: n.Type, Field: n.Field, CreatedAt: n.CreatedAt}
}

// NoticesOutput is the body of myModerationNotices (MOD-33).
type NoticesOutput struct {
	Notices []Notice `json:"notices"`
}

func (h *Handler) registerMyModerationNotices(api huma.API) {
	uc := biz.NewNotices(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "myModerationNotices", get, "/moderation/notices", "Warnings and cleared-content notices not yet acknowledged, oldest first (MOD-33)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[NoticesOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			n, err := uc.Run(ctx, userID)
			return httpx.Wrap(NoticesOutput{Notices: listOf(n, noticeOf)}, err)
		})
}
