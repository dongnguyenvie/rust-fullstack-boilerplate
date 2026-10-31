package biz

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
)

// Metrics is the ACTIVE_SUBSCRIPTIONS and REVENUE source of the admin dashboard.
type Metrics struct {
	store Store
	d     Deps
}

// NewMetrics builds the source.
func NewMetrics(store Store, d Deps) *Metrics { return &Metrics{store: store, d: d} }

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

// AdminSubscription is the "subscription" section of a member's detail page.
type AdminSubscription struct {
	Tier      enum.SubscriptionTier   `json:"tier"`
	ExpiresAt *time.Time              `json:"expiresAt"`
	Status    *enum.EntitlementStatus `json:"status"`
}

// Section is the admin UserDetailSection "subscription".
type Section struct {
	store Store
	d     Deps
}

// NewSection builds the section.
func NewSection(store Store, d Deps) *Section { return &Section{store: store, d: d} }

var _ adminport.UserDetailSection = (*Section)(nil)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "subscription" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return AdminSubscription{} }

// Load implements admin port.UserDetailSection: the current entitlement with the latest end.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	e, err := s.store.CurrentEntitlement(ctx, userID, "", s.d.Clock.Now())
	if err != nil {
		return nil, err
	}
	if e == nil {
		return AdminSubscription{Tier: enum.SubscriptionTierFree}, nil
	}
	status := enum.EntitlementStatus(e.Status)
	return AdminSubscription{Tier: enum.SubscriptionTier(e.Plan), ExpiresAt: ptr(e.ExpiresAt), Status: &status}, nil
}

// PaidUsers is the tier filter of the admin member search (ADM-8).
type PaidUsers struct {
	store Store
	d     Deps
}

// NewPaidUsers builds the index.
func NewPaidUsers(store Store, d Deps) *PaidUsers { return &PaidUsers{store: store, d: d} }

// PaidUserIDs are members with a current entitlement of tier; "" is any paid tier.
func (p *PaidUsers) PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error) {
	return p.store.PaidUserIDs(ctx, tier, p.d.Clock.Now())
}

// Purge is ACC-61: the purge removes the member's entitlements, store links, ledger, invite
// code, referrals and promo redemptions.
func Purge(ctx context.Context, store Store, ent *Entitlements, userID string) error {
	if err := store.Purge(ctx, userID); err != nil {
		return err
	}
	ent.Invalidate(ctx, userID)
	return nil
}
