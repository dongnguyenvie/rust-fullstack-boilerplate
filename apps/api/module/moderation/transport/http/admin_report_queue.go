package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// ReportQueueInput filters the report queue (MOD-92).
type ReportQueueInput struct {
	paging.Input
	Status enum.ReportStatus `query:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED" doc:"Omitted: open reports (OPEN and IN_REVIEW)"`
	Reason enum.ReportReason `query:"reason" enum:"FAKE_PROFILE,INAPPROPRIATE_PHOTOS,INAPPROPRIATE_MESSAGES,HARASSMENT,SPAM_SCAM,UNDERAGE,OFFLINE_BEHAVIOR,OTHER"`
}

// ReportQueueOutput is the body of adminReportQueue.
type ReportQueueOutput = paging.Page[ReportItem]

func (h *Handler) registerAdminReportQueue(api huma.API) {
	uc := biz.NewReportQueue(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminReportQueue", get, "/admin/moderation/reports", "Reports by priority, target auto-hide and open-report count (MOD-31)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *ReportQueueInput) (*httpx.Output[ReportQueueOutput], error) {
			page, err := uc.Run(ctx, in.Status, string(in.Reason), in.Input)
			return httpx.Wrap(mapPage(page, reportItemOf), err)
		})
}
