package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/moderation/biz"
)

func (h *Handler) registerAcknowledgeModerationNotice(api huma.API) {
	uc := biz.NewAcknowledgeNotice(h.Store, h.Deps)
	huma.Register(api, h.memberOp(api, "acknowledgeModerationNotice", post, "/moderation/notices/{id}/acknowledge", "The member's OK on a notice (MOD-37)"),
		func(ctx context.Context, in *idPath) (*httpx.Output[ModerationOKOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			return httpx.Wrap(ModerationOKOutput{OK: true}, uc.Run(ctx, userID, in.ID))
		})
}
