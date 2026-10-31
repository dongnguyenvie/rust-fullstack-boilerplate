package http

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// QueueCounts are the numbers of MOD-92.
type QueueCounts struct {
	ReportsByStatus             []StatusCount `json:"reportsByStatus"`
	AutoHidden                  int           `json:"autoHidden"`
	PendingPhotos               int           `json:"pendingPhotos"`
	OldestOpenReportAt          *time.Time    `json:"oldestOpenReportAt"`
	OldestPendingPhotoAt        *time.Time    `json:"oldestPendingPhotoAt"`
	MyClaims                    int           `json:"myClaims"`
	OpenFlags                   int           `json:"openFlags"`
	PendingVerifications        int           `json:"pendingVerifications"`
	OldestPendingVerificationAt *time.Time    `json:"oldestPendingVerificationAt"`
	PendingAppeals              int           `json:"pendingAppeals"`
}

// StatusCount is a report count per status.
type StatusCount struct {
	Status enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Count  int               `json:"count"`
}

// CountsOutput is the body of adminModerationQueueCounts.
type CountsOutput struct {
	Counts QueueCounts `json:"counts"`
}

func queueCountsOf(c biz.QueueCountsView) QueueCounts {
	out := QueueCounts{AutoHidden: c.AutoHidden, PendingPhotos: c.PendingPhotos, OldestOpenReportAt: c.OldestOpenReportAt, OldestPendingPhotoAt: c.OldestPendingPhotoAt,
		MyClaims: c.MyClaims, OpenFlags: c.OpenFlags, PendingVerifications: c.PendingVerifications, OldestPendingVerificationAt: c.OldestPendingVerificationAt,
		PendingAppeals: c.PendingAppeals}
	for _, s := range c.ReportsByStatus {
		out.ReportsByStatus = append(out.ReportsByStatus, StatusCount{Status: s.Status, Count: s.Count})
	}
	return out
}

func (h *Handler) registerAdminModerationQueueCounts(api huma.API) {
	uc := biz.NewQueueCounts(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminModerationQueueCounts", get, "/admin/moderation/counts", "Queue counts for the admin home (MOD-92); any admin"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[CountsOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			c, err := uc.Run(ctx, id)
			return httpx.Wrap(CountsOutput{Counts: queueCountsOf(c)}, err)
		})
}
