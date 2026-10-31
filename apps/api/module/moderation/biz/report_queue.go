package biz

import (
	"context"

	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/model"
)

// ReportQueue lists reports: auto-hidden targets first, then urgent, then the target's open
// reports, low-trust last, oldest first (MOD-31).
type ReportQueue struct {
	items reportItems
	d     Deps
}

// NewReportQueue returns the use case.
func NewReportQueue(store ClaimsStore, d Deps) *ReportQueue {
	return &ReportQueue{items: newReportItems(store, d), d: d}
}

// Run is one page; status "" means open (OPEN and IN_REVIEW).
func (u *ReportQueue) Run(ctx context.Context, status enum.ReportStatus, reason string, in paging.Input) (paging.Page[ReportItem], error) {
	offset, err := OffsetOf(in)
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	statuses := model.OpenReportStatuses
	if status != "" {
		statuses = []enum.ReportStatus{status}
	}
	rows, err := u.d.Reports.ReportQueue(ctx, statuses, reason, offset, in.Size()+1)
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	items, err := u.items.of(ctx, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, ReportItem{})
	}
	return OffsetPage(items, in, offset)
}
