package swipes

import (
	"context"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/swipes/biz"
	swipeshttp "api/module/swipes/transport/http"
)

// MetricSource is the SWIPES metric of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource {
	return metrics{biz.NewMetrics(m.store, m.deps)}
}

// UserDetailSection is the "swipes" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection {
	return section{biz.NewSection(m.store, m.deps)}
}

// metrics is the admin MetricSource of SWIPES (ADM-40): the total and one row per action.
type metrics struct{ uc *biz.Metrics }

var _ adminport.MetricSource = metrics{}

// Metrics implements admin port.MetricSource.
func (metrics) Metrics() []enum.AdminMetric { return []enum.AdminMetric{enum.AdminMetricSwipes} }

// Compute implements admin port.MetricSource.
func (s metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	counts, err := s.uc.Counts(ctx, day)
	if err != nil {
		return nil, err
	}
	total := 0
	out := []adminport.MetricValue{}
	for action, n := range counts {
		total += n
		out = append(out, adminport.MetricValue{Metric: enum.AdminMetricSwipes, Dimensions: map[string]string{"action": action}, Value: float64(n)})
	}
	return append([]adminport.MetricValue{{Metric: enum.AdminMetricSwipes, Dimensions: map[string]string{}, Value: float64(total)}}, out...), nil
}

// section is the admin UserDetailSection "swipes".
type section struct{ uc *biz.Section }

var _ adminport.UserDetailSection = section{}

// Name implements admin port.UserDetailSection.
func (section) Name() string { return "swipes" }

// Shape implements admin port.UserDetailSection.
func (section) Shape() any { return swipeshttp.SwipeActivity{} }

// Load implements admin port.UserDetailSection.
func (s section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	swipes, likes, err := s.uc.Run(ctx, userID)
	if err != nil {
		return nil, err
	}
	return swipeshttp.SwipeActivity{Swipes: swipes, Likes: likes}, nil
}
