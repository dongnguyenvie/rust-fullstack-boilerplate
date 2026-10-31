package biz

import (
	"context"
	"errors"
	"slices"
	"time"

	"api/internal/enum"
	"api/module/admin/model"
	"api/module/admin/port"
)

// Aggregator writes the daily_metrics rows (ADM-40..43) from the sources the modules provide.
type Aggregator struct {
	store   MetricsStore
	sources []port.MetricSource
	d       Deps
	loc     *time.Location
}

// NewAggregator returns the nightly aggregation.
func NewAggregator(store MetricsStore, sources []port.MetricSource, d Deps) (*Aggregator, error) {
	loc, err := time.LoadLocation(model.MetricsTimeZone)
	if err != nil {
		return nil, err
	}
	return &Aggregator{store: store, sources: sources, d: d, loc: loc}, nil
}

// RunDaily is ADM-41: the day that just ended (snapshots included) and a rewrite of the day before.
func (a *Aggregator) RunDaily(ctx context.Context) error {
	yesterday := a.d.Clock.Now().In(a.loc).AddDate(0, 0, -1).Format(dateLayout)
	if err := a.Compute(ctx, yesterday, true); err != nil {
		return err
	}
	before, _ := time.Parse(dateLayout, yesterday)
	return a.Compute(ctx, before.AddDate(0, 0, -1).Format(dateLayout), false)
}

// Backfill is ADM-42: event metrics for the last days days; snapshots only for yesterday.
func (a *Aggregator) Backfill(ctx context.Context, days int) error {
	yesterday, _ := time.Parse(dateLayout, a.d.Clock.Now().In(a.loc).AddDate(0, 0, -1).Format(dateLayout))
	for back := days - 1; back >= 0; back-- {
		if err := a.Compute(ctx, yesterday.AddDate(0, 0, -back).Format(dateLayout), back == 0); err != nil {
			return err
		}
	}
	return nil
}

// Compute recomputes one business day and replaces its rows, so a rerun never duplicates.
func (a *Aggregator) Compute(ctx context.Context, date string, snapshots bool) error {
	start, err := time.ParseInLocation(dateLayout, date, a.loc)
	if err != nil {
		return err
	}
	day := port.MetricDay{Date: date, Start: start.UTC(), End: start.AddDate(0, 0, 1).UTC()}
	var rows []StoredMetric
	var measured []enum.AdminMetric
	var errs []error
	for _, src := range a.sources {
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
		if err := a.store.ReplaceDay(ctx, date, names, rows, a.d.Clock.Now()); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}
