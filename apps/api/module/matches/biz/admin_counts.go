package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// DemoMembers reads which members are demo members (users module).
type DemoMembers interface {
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// AdminCountsStore is what the admin counts need from storage.
type AdminCountsStore interface {
	// CreatedBetween are the pairs of the matches made in [start, end).
	CreatedBetween(ctx context.Context, start, end time.Time) ([]model.Match, error)
	// MatchCount counts the member's matches, active or ended.
	MatchCount(ctx context.Context, userID string) (int, error)
}

// AdminCounts are the matches numbers of the admin console: the MATCHES metric (ADM-40) and the
// "matches" section of a member's page.
type AdminCounts struct {
	store AdminCountsStore
	d     Deps
}

// NewAdminCounts returns the counts.
func NewAdminCounts(store AdminCountsStore, d Deps) *AdminCounts {
	return &AdminCounts{store: store, d: d}
}

// MatchesMade counts the matches made in [start, end) between non-demo members.
func (u *AdminCounts) MatchesMade(ctx context.Context, start, end time.Time) (int, error) {
	rows, err := u.store.CreatedBetween(ctx, start, end)
	if err != nil || len(rows) == 0 {
		return 0, err
	}
	ids := make([]string, 0, 2*len(rows))
	for _, m := range rows {
		ids = append(ids, m.UserLowID, m.UserHighID)
	}
	demo, err := u.d.DemoMembers.DemoAmong(ctx, ids)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, m := range rows {
		if !demo[m.UserLowID] && !demo[m.UserHighID] {
			n++
		}
	}
	return n, nil
}

// MatchCount counts the member's matches, active or ended.
func (u *AdminCounts) MatchCount(ctx context.Context, userID string) (int, error) {
	return u.store.MatchCount(ctx, userID)
}
