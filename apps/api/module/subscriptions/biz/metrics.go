package biz

import (
	"context"
	"slices"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
)

// demoBatch is how many member ids one demo-member read takes.
const demoBatch = 1000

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

// MetricsStore is what the admin metrics need from storage. The aggregates leave out the members
// in exclude (demo members, ADM-40), which the users module names.
type MetricsStore interface {
	// SubscriberIDs are the members covered by a non-revoked entitlement at dayEnd.
	SubscriberIDs(ctx context.Context, dayEnd time.Time) ([]string, error)
	ActiveSubscriptions(ctx context.Context, dayEnd time.Time, exclude []string) ([]PlanCount, error)
	// RevenueUserIDs are the members with a production transaction purchased in [start, end).
	RevenueUserIDs(ctx context.Context, start, end time.Time) ([]string, error)
	Revenue(ctx context.Context, start, end time.Time, exclude []string) ([]RevenueRow, error)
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

// demoAmong are the demo members among ids, asked of the users module in batches.
func (m *Metrics) demoAmong(ctx context.Context, ids []string) ([]string, error) {
	var out []string
	for chunk := range slices.Chunk(ids, demoBatch) {
		found, err := m.d.DemoMembers.DemoAmong(ctx, chunk)
		if err != nil {
			return nil, err
		}
		for id := range found {
			out = append(out, id)
		}
	}
	return out, nil
}

// Compute implements admin port.MetricSource: members covered at the end of the day once each on
// their highest plan (SUB-4), and the gross revenue estimate per store and currency (no total
// row: currencies never add up).
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	subscribers, err := m.store.SubscriberIDs(ctx, day.End)
	if err != nil {
		return nil, err
	}
	demo, err := m.demoAmong(ctx, subscribers)
	if err != nil {
		return nil, err
	}
	plans, err := m.store.ActiveSubscriptions(ctx, day.End, demo)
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
	payers, err := m.store.RevenueUserIDs(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	demo, err = m.demoAmong(ctx, payers)
	if err != nil {
		return nil, err
	}
	revenue, err := m.store.Revenue(ctx, day.Start, day.End, demo)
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
