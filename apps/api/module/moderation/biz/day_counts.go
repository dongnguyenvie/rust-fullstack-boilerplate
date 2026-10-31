package biz

import (
	"context"
	"time"
)

// DemoMembers are the demo members (users), left out of the dashboard counts.
type DemoMembers interface {
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// DayCountsStore is what the dashboard counts need from storage.
type DayCountsStore interface {
	// BannedBetween are the members of the BAN actions taken in [start, end), one per action.
	BannedBetween(ctx context.Context, start, end time.Time) ([]string, error)
}

// DayCounts are the reports filed and the bans taken in a day for the dashboard (REPORTS, BANS);
// demo members are left out.
type DayCounts struct {
	store DayCountsStore
	d     Deps
}

// NewDayCounts returns the use case.
func NewDayCounts(store DayCountsStore, d Deps) *DayCounts { return &DayCounts{store: store, d: d} }

// Run counts [start, end): reports by non-demo reporters, bans of non-demo members.
func (u *DayCounts) Run(ctx context.Context, start, end time.Time) (reports, bans int, err error) {
	reporters, err := u.d.Reports.ReportersBetween(ctx, start, end)
	if err != nil {
		return 0, 0, err
	}
	banned, err := u.store.BannedBetween(ctx, start, end)
	if err != nil {
		return 0, 0, err
	}
	demo, err := u.d.DemoMembers.DemoAmong(ctx, append(append([]string{}, reporters...), banned...))
	if err != nil {
		return 0, 0, err
	}
	return countNot(reporters, demo), countNot(banned, demo), nil
}

// countNot counts the ids not in the set.
func countNot(ids []string, set map[string]bool) int {
	n := 0
	for _, id := range ids {
		if !set[id] {
			n++
		}
	}
	return n
}
