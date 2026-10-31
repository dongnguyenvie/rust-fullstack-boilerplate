package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// FlagQueueInput filters the flag queue (MOD-39).
type FlagQueueInput struct {
	paging.Input
	Type enum.UserFlagType `query:"type" enum:"LIKE_EVERYONE,RATE_LIMITED,AUTO_HIDDEN,PHOTO_REJECTIONS,OFFENSIVE_MESSAGES"`
}

// FlagQueueOutput is the body of adminFlagQueue.
type FlagQueueOutput = paging.Page[FlagItem]

func (h *Handler) registerAdminFlagQueue(api huma.API) {
	uc := biz.NewFlagQueue(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminFlagQueue", get, "/admin/moderation/flags", "Unresolved automatic flags, urgent first (MOD-39)", enum.PermissionKeyFlagReview),
		func(ctx context.Context, in *FlagQueueInput) (*httpx.Output[FlagQueueOutput], error) {
			page, err := uc.Run(ctx, in.Type, in.Input)
			return httpx.Wrap(mapPage(page, flagItemOf), err)
		})
}
