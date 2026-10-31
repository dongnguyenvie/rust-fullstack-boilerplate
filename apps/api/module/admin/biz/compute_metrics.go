package biz

import (
	"context"
	"errors"
	"slices"
	"time"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/admin/port"
)

// computeDay recomputes one business day from every source and replaces its rows, so a rerun
// never duplicates (ADM-40..43). It is the step the daily and the backfill use cases share.
func computeDay(ctx context.Context, d Deps, store replaceDayStore, date string, snapshots bool) error {
	loc, err := metricsZone()
	if err != nil {
		return apperror.Internal(err)
	}
	start, err := time.ParseInLocation(dateLayout, date, loc)
	if err != nil {
		return err
	}
	day := port.MetricDay{Date: date, Start: start.UTC(), End: start.AddDate(0, 0, 1).UTC()}
	var rows []StoredMetric
	var measured []enum.AdminMetric
	var errs []error
	for _, src := range d.Sources {
		values, err := src.Compute(ctx, day, snapshots)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		for _, m := range src.Metrics() {
			if (snapshots || !slices.Contains(snapshotMetrics, m)) && !slices.Contains(measured, m) {
				measured = append(measured, m)
			}
		}
		for _, v := range values {
			if !snapshots && slices.Contains(snapshotMetrics, v.Metric) {
				continue
			}
			rows = append(rows, StoredMetric{
				Date: date, Metric: string(v.Metric), DimensionKey: DimensionKey(v.Dimensions),
				Dimensions: v.Dimensions, Value: v.Value,
			})
		}
	}
	if len(measured) > 0 {
		names := make([]string, len(measured))
		for i, m := range measured {
			names[i] = string(m)
		}
		if err := store.ReplaceDay(ctx, date, names, rows, d.Clock.Now()); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

// yesterday is the business day that just ended.
func yesterday(d Deps) (time.Time, error) {
	loc, err := metricsZone()
	if err != nil {
		return time.Time{}, apperror.Internal(err)
	}
	day, _ := time.Parse(dateLayout, d.Clock.Now().In(loc).AddDate(0, 0, -1).Format(dateLayout))
	return day, nil
}
