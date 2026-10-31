package biz

import "context"

// MetricsDailyStore is what the nightly aggregation needs from storage.
type MetricsDailyStore interface{ replaceDayStore }

// MetricsDaily is ADM-41: the day that just ended (snapshots included) and a rewrite of the day
// before. It is the job admin.metrics.daily.
type MetricsDaily struct {
	store MetricsDailyStore
	d     Deps
}

// NewMetricsDaily returns the use case.
func NewMetricsDaily(store MetricsDailyStore, d Deps) *MetricsDaily {
	return &MetricsDaily{store: store, d: d}
}

// Run aggregates yesterday with its snapshots and rewrites the day before.
func (u *MetricsDaily) Run(ctx context.Context) error {
	day, err := yesterday(u.d)
	if err != nil {
		return err
	}
	if err := computeDay(ctx, u.d, u.store, day.Format(dateLayout), true); err != nil {
		return err
	}
	return computeDay(ctx, u.d, u.store, day.AddDate(0, 0, -1).Format(dateLayout), false)
}
