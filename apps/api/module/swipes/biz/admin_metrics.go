package biz

import (
	"context"

	adminport "api/module/admin/port"
)

// DemoMembers reads which members are demo members (users module).
type DemoMembers interface {
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// SwiperCount is the swipes of one action one member made in a day.
type SwiperCount struct {
	SwiperID string
	Action   string
	N        int
}

// MetricsStore is what the SWIPES metric needs from storage.
type MetricsStore interface {
	// SwipesBySwiper counts the swipes made in [start, end) per swiper and action.
	SwipesBySwiper(ctx context.Context, day adminport.MetricDay) ([]SwiperCount, error)
}

// demoBatch bounds one DemoAmong call.
const demoBatch = 500

// Metrics is the SWIPES metric of the admin console (ADM-40): the total and one row per action,
// demo members left out.
type Metrics struct {
	store MetricsStore
	d     Deps
}

// NewMetrics returns the use case.
func NewMetrics(store MetricsStore, d Deps) *Metrics { return &Metrics{store: store, d: d} }

// Counts is the non-demo swipes made in the day per action.
func (u *Metrics) Counts(ctx context.Context, day adminport.MetricDay) (map[string]int, error) {
	rows, err := u.store.SwipesBySwiper(ctx, day)
	if err != nil || len(rows) == 0 {
		return map[string]int{}, err
	}
	seen := map[string]bool{}
	var swipers []string
	for _, r := range rows {
		if !seen[r.SwiperID] {
			seen[r.SwiperID] = true
			swipers = append(swipers, r.SwiperID)
		}
	}
	demo := map[string]bool{}
	for i := 0; i < len(swipers); i += demoBatch {
		found, err := u.d.DemoMembers.DemoAmong(ctx, swipers[i:min(i+demoBatch, len(swipers))])
		if err != nil {
			return nil, err
		}
		for id := range found {
			demo[id] = true
		}
	}
	out := map[string]int{}
	for _, r := range rows {
		if !demo[r.SwiperID] {
			out[r.Action] += r.N
		}
	}
	return out, nil
}
