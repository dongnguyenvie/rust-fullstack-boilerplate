package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// FlagOutput is the body of adminDismissFlag.
type FlagOutput struct {
	Flag FlagItem `json:"flag"`
}

func (h *Handler) registerAdminDismissFlag(api huma.API) {
	uc := biz.NewDismissFlag(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminDismissFlag", post, "/admin/moderation/flags/{id}/dismiss", "Closes one open flag; dismissing AUTO_HIDDEN lifts the hide (MOD-39)", enum.PermissionKeyFlagReview),
		func(ctx context.Context, in *idPath) (*httpx.Output[FlagOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			f, err := uc.Run(ctx, id, in.ID)
			return httpx.Wrap(FlagOutput{Flag: flagItemOf(f)}, err)
		})
}
