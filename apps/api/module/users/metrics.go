package users

import (
	"context"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/users/biz"
)

// metrics is the dashboard source of the member counts (admin.WithMetricSources).
type metrics struct{ uc *biz.MemberMetrics }

func (metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{
		enum.AdminMetricDau, enum.AdminMetricWau, enum.AdminMetricMau, enum.AdminMetricSignUps, enum.AdminMetricOnboardingCompletions,
	}
}

func (m metrics) Compute(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error) {
	return m.uc.Run(ctx, day, snapshots)
}
