package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// QueueTotals are the number of the appeal queue (this module's table).
type QueueTotals struct {
	PendingAppeals int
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
	ReportsByStatus    []StatusCount
	AutoHidden         int
	OldestOpenReportAt *time.Time
	MyClaims           int
	OpenFlags          int
	PendingAppeals     int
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
	out := QueueCountsView{AutoHidden: reports.AutoHidden, OldestOpenReportAt: reports.OldestOpenReportAt,
		MyClaims: mine, OpenFlags: reports.OpenFlags, PendingAppeals: totals.PendingAppeals}
	for _, st := range enum.ReportStatusValues {
		out.ReportsByStatus = append(out.ReportsByStatus, StatusCount{Status: st, Count: reports.ReportsByStatus[st]})
	}
	return out, nil
}
