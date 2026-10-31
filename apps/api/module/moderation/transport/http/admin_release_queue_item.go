package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/moderation/biz"
)

func (h *Handler) registerAdminReleaseQueueItem(api huma.API) {
	uc := biz.NewReleaseItem(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminReleaseQueueItem", post, "/admin/moderation/claims/release", "Drops the caller's own claim"),
		func(ctx context.Context, in *ClaimInput) (*httpx.Output[ModerationOKOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			return httpx.Wrap(ModerationOKOutput{OK: true}, uc.Run(ctx, id, in.Body.Type, in.Body.ID))
		})
}
