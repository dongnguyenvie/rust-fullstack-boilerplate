package biz

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
)

// MemberMetricsStore is what the member counts need from storage.
type MemberMetricsStore interface {
	// ActiveCounts are the DAU, WAU and MAU of the members last active up to the day (demo members left out).
	ActiveCounts(ctx context.Context, day adminport.MetricDay) (dau, wau, mau int64, err error)
	// DemoUserIDs are the demo members.
	DemoUserIDs(ctx context.Context) ([]string, error)
	// SignUpIDs are the non-demo members created in [start, end).
	SignUpIDs(ctx context.Context, start, end time.Time) ([]string, error)
	// OnboardingCompletions counts the non-demo members that finished onboarding in [start, end).
	OnboardingCompletions(ctx context.Context, start, end time.Time) (int64, error)
}

// MemberMetrics are the users metrics of the dashboard (ADM-40..42): DAU / WAU / MAU (snapshots,
// DAU also per platform), sign-ups (also per first-session platform), onboarding completions. The
// platform of a session is auth's.
type MemberMetrics struct {
	store MemberMetricsStore
	d     Deps
}

// NewMemberMetrics returns the use case.
func NewMemberMetrics(store MemberMetricsStore, d Deps) *MemberMetrics {
	return &MemberMetrics{store: store, d: d}
}

// Run computes the metrics of the day.
func (u *MemberMetrics) Run(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error) {
	var out []adminport.MetricValue
	total := func(m enum.AdminMetric, v int64) {
		out = append(out, adminport.MetricValue{Metric: m, Dimensions: map[string]string{}, Value: float64(v)})
	}
	if snapshots {
		dau, wau, mau, err := u.store.ActiveCounts(ctx, day)
		if err != nil {
			return nil, err
		}
		total(enum.AdminMetricDau, dau)
		total(enum.AdminMetricWau, wau)
		total(enum.AdminMetricMau, mau)
		demo, err := u.store.DemoUserIDs(ctx)
		if err != nil {
			return nil, err
		}
		platforms, err := u.d.Identities.ActiveUsersByPlatform(ctx, day.Start, demo)
		if err != nil {
			return nil, err
		}
		for _, p := range platforms {
			out = append(out, adminport.MetricValue{Metric: enum.AdminMetricDau, Dimensions: map[string]string{"platform": p.Platform}, Value: float64(p.Users)})
		}
	}
	// Sign-ups by the platform of the member's first session; members without one only count in the total.
	signUps, err := u.store.SignUpIDs(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	total(enum.AdminMetricSignUps, int64(len(signUps)))
	first, err := u.d.Identities.FirstPlatforms(ctx, signUps)
	if err != nil {
		return nil, err
	}
	byPlatform := map[string]int64{}
	for _, platform := range first {
		byPlatform[platform]++
	}
	for platform, n := range byPlatform {
		out = append(out, adminport.MetricValue{Metric: enum.AdminMetricSignUps, Dimensions: map[string]string{"platform": platform}, Value: float64(n)})
	}
	onboarded, err := u.store.OnboardingCompletions(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	total(enum.AdminMetricOnboardingCompletions, onboarded)
	return out, nil
}
