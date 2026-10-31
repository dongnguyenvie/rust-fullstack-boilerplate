package biz

import (
	"context"
	"time"
)

// DayCountsStore is what the dashboard counts need from storage.
type DayCountsStore interface {
	// BannedBetween are the members of the BAN actions taken in [start, end), one per action.
	BannedBetween(ctx context.Context, start, end time.Time) ([]string, error)
}

// DayCounts are the reports filed and the bans taken in a day for the dashboard (REPORTS, BANS).
type DayCounts struct {
	store DayCountsStore
	d     Deps
}

// NewDayCounts returns the use case.
func NewDayCounts(store DayCountsStore, d Deps) *DayCounts { return &DayCounts{store: store, d: d} }

// Run counts [start, end): reports by reporters, bans of members.
func (u *DayCounts) Run(ctx context.Context, start, end time.Time) (reports, bans int, err error) {
	reporters, err := u.d.Reports.ReportersBetween(ctx, start, end)
	if err != nil {
		return 0, 0, err
	}
	banned, err := u.store.BannedBetween(ctx, start, end)
	if err != nil {
		return 0, 0, err
	}
	return len(reporters), len(banned), nil
}
