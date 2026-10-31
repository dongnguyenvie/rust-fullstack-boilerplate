package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	screeningbiz "api/module/moderation/screening/biz"
)

// PhotoQueueInput pages the photo queue.
type PhotoQueueInput struct{ paging.Input }

// PhotoQueueOutput is the body of adminPhotoQueue.
type PhotoQueueOutput = paging.Page[PhotoItem]

func (h *Handler) registerAdminPhotoQueue(api huma.API) {
	uc := screeningbiz.NewPhotoQueue(h.ScreeningStore, h.ScreeningDeps)
	huma.Register(api, h.adminOp(api, "adminPhotoQueue", get, "/admin/moderation/photos", "Screenings that need a moderator: urgent first, then oldest (MOD-13, MOD-74)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *PhotoQueueInput) (*httpx.Output[PhotoQueueOutput], error) {
			page, err := uc.Run(ctx, in.Input)
			return httpx.Wrap(mapPage(page, photoItemOf), err)
		})
}
