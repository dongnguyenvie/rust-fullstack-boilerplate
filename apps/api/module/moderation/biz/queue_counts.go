package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// QueueTotals are the numbers of the photo, verification and appeal queues (this module's tables).
type QueueTotals struct {
	PendingPhotos               int
	OldestPendingPhotoAt        *time.Time
	PendingVerifications        int
	OldestPendingVerificationAt *time.Time
	PendingAppeals              int
}

// QueueCountsStore is what the queue counts need from storage.
type QueueCountsStore interface {
	QueueTotals(ctx context.Context) (QueueTotals, error)
	CountLiveClaims(ctx context.Context, moderatorID string, now time.Time) (int, error)
}

// StatusCount is a report count per status.
type StatusCount struct {
	Status enum.ReportStatus
	Count  int
}

// QueueCountsView are the numbers of MOD-92.
type QueueCountsView struct {
	ReportsByStatus             []StatusCount
	AutoHidden                  int
	PendingPhotos               int
	OldestOpenReportAt          *time.Time
	OldestPendingPhotoAt        *time.Time
	MyClaims                    int
	OpenFlags                   int
	PendingVerifications        int
	OldestPendingVerificationAt *time.Time
	PendingAppeals              int
}

// QueueCounts feeds the admin home and the queue tabs (MOD-92).
type QueueCounts struct {
	store QueueCountsStore
	d     Deps
}

// NewQueueCounts returns the use case.
func NewQueueCounts(store QueueCountsStore, d Deps) *QueueCounts {
	return &QueueCounts{store: store, d: d}
}

// Run counts the queues and the caller's live claims.
func (u *QueueCounts) Run(ctx context.Context, moderatorID string) (QueueCountsView, error) {
	reports, err := u.d.Reports.Counts(ctx)
	if err != nil {
		return QueueCountsView{}, err
	}
	totals, err := u.store.QueueTotals(ctx)
	if err != nil {
		return QueueCountsView{}, err
	}
	mine, err := u.store.CountLiveClaims(ctx, moderatorID, u.d.Clock.Now())
	if err != nil {
		return QueueCountsView{}, err
	}
	out := QueueCountsView{AutoHidden: reports.AutoHidden, PendingPhotos: totals.PendingPhotos, OldestOpenReportAt: reports.OldestOpenReportAt,
		OldestPendingPhotoAt: totals.OldestPendingPhotoAt, MyClaims: mine, OpenFlags: reports.OpenFlags, PendingVerifications: totals.PendingVerifications,
		OldestPendingVerificationAt: totals.OldestPendingVerificationAt, PendingAppeals: totals.PendingAppeals}
	for _, st := range enum.ReportStatusValues {
		out.ReportsByStatus = append(out.ReportsByStatus, StatusCount{Status: st, Count: reports.ReportsByStatus[st]})
	}
	return out, nil
}
