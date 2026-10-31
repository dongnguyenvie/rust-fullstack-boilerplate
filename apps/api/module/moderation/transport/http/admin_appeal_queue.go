package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// AppealQueueInput filters the appeal queue (MOD-84).
type AppealQueueInput struct {
	paging.Input
	Status enum.AppealStatus `query:"status" enum:"PENDING,UPHELD,OVERTURNED" default:"PENDING"`
}

// AppealQueueOutput is the body of adminAppealQueue.
type AppealQueueOutput = paging.Page[AppealItem]

func (h *Handler) registerAdminAppealQueue(api huma.API) {
	uc := biz.NewAppealQueue(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminAppealQueue", get, "/admin/moderation/appeals", "Appeals of a status: pending oldest first (MOD-84)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *AppealQueueInput) (*httpx.Output[AppealQueueOutput], error) {
			page, err := uc.Run(ctx, in.Status, in.Input)
			return httpx.Wrap(mapPage(page, appealItemOf), err)
		})
}
