package biz

import "context"

// MetricsBackfillStore is what the backfill needs from storage.
type MetricsBackfillStore interface{ replaceDayStore }

// MetricsBackfill is ADM-42: event metrics for the last days days; snapshots only for yesterday.
// It is the job admin.metrics.backfill.
type MetricsBackfill struct {
	store MetricsBackfillStore
	d     Deps
}

// NewMetricsBackfill returns the use case.
func NewMetricsBackfill(store MetricsBackfillStore, d Deps) *MetricsBackfill {
	return &MetricsBackfill{store: store, d: d}
}

// Run recomputes the last days days, oldest first.
func (u *MetricsBackfill) Run(ctx context.Context, days int) error {
	last, err := yesterday(u.d)
	if err != nil {
		return err
	}
	for back := days - 1; back >= 0; back-- {
		if err := computeDay(ctx, u.d, u.store, last.AddDate(0, 0, -back).Format(dateLayout), back == 0); err != nil {
			return err
		}
	}
	return nil
}
