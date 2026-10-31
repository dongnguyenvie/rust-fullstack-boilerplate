package biz

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
)

// PlanCount is ACTIVE_SUBSCRIPTIONS for one plan.
type PlanCount struct {
	Plan  string
	Value int
}

// RevenueRow is REVENUE for one store and currency; Currency or Value nil = unpriced rows.
type RevenueRow struct {
	Store    string
	Currency *string
	Value    *float64
	Count    int
}

// MetricsStore is what the admin metrics need from storage.
type MetricsStore interface {
	ActiveSubscriptions(ctx context.Context, dayEnd time.Time) ([]PlanCount, error)
	Revenue(ctx context.Context, start, end time.Time) ([]RevenueRow, error)
}

// Metrics is the ACTIVE_SUBSCRIPTIONS and REVENUE source of the admin dashboard.
type Metrics struct {
	store MetricsStore
	d     Deps
}

// NewMetrics builds the source.
func NewMetrics(store MetricsStore, d Deps) *Metrics { return &Metrics{store: store, d: d} }

var _ adminport.MetricSource = (*Metrics)(nil)

// Metrics implements admin port.MetricSource.
func (m *Metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{enum.AdminMetricActiveSubscriptions, enum.AdminMetricRevenue}
}

// Compute implements admin port.MetricSource: members covered at the end of the day once each on
// their highest plan (SUB-4), and the gross revenue estimate per store and currency (no total
// row: currencies never add up).
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	plans, err := m.store.ActiveSubscriptions(ctx, day.End)
	if err != nil {
		return nil, err
	}
	total := 0
	out := []adminport.MetricValue{}
	for _, p := range plans {
		total += p.Value
		out = append(out, adminport.MetricValue{
			Metric: enum.AdminMetricActiveSubscriptions, Dimensions: map[string]string{"plan": p.Plan}, Value: float64(p.Value),
		})
	}
	out = append([]adminport.MetricValue{{
		Metric: enum.AdminMetricActiveSubscriptions, Dimensions: map[string]string{}, Value: float64(total),
	}}, out...)
	revenue, err := m.store.Revenue(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	unpriced := 0
	for _, r := range revenue {
		if r.Currency == nil || r.Value == nil {
			unpriced += r.Count
			continue
		}
		out = append(out, adminport.MetricValue{
			Metric: enum.AdminMetricRevenue, Dimensions: map[string]string{"store": r.Store, "currency": *r.Currency}, Value: *r.Value,
		})
	}
	if unpriced > 0 {
		m.d.Log.WarnContext(ctx, "subscriptions: revenue skipped transactions without a price", "date", day.Date, "count", unpriced)
	}
	return out, nil
}
