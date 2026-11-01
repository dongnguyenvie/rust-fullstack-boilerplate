package biz_test

import (
	"context"
	"testing"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"
	"api/module/users/biz"
)

type metricsStore struct {
	biz.Store
	signUps []string
}

func (s metricsStore) ActiveCounts(context.Context, adminport.MetricDay) (int64, int64, int64, error) {
	return 5, 9, 20, nil
}

func (s metricsStore) SignUpIDs(context.Context, time.Time, time.Time) ([]string, error) {
	return s.signUps, nil
}

func (s metricsStore) OnboardingCompletions(context.Context, time.Time, time.Time) (int64, error) {
	return 2, nil
}

type platformIdentities struct{ authport.UsersReads }

func (platformIdentities) ActiveUsersByPlatform(context.Context, time.Time, []string) ([]authport.PlatformUsers, error) {
	return []authport.PlatformUsers{{Platform: "ios", Users: 3}}, nil
}

func (platformIdentities) FirstPlatforms(context.Context, []string) (map[string]string, error) {
	return map[string]string{"u1": "ios", "u2": "ios"}, nil
}

// Every member counts (no demo filter); u3 has no session so it only counts in the total.
func TestMemberMetricsRun(t *testing.T) {
	uc := biz.NewMemberMetrics(metricsStore{signUps: []string{"u1", "u2", "u3"}}, biz.Deps{Identities: platformIdentities{}})
	day := adminport.MetricDay{Start: time.Now().Add(-24 * time.Hour), End: time.Now()}
	got, err := uc.Run(context.Background(), day, true)
	if err != nil {
		t.Fatal(err)
	}
	type key struct {
		m        enum.AdminMetric
		platform string
	}
	vals := map[key]float64{}
	for _, v := range got {
		vals[key{v.Metric, v.Dimensions["platform"]}] = v.Value
	}
	want := map[key]float64{
		{enum.AdminMetricDau, ""}: 5, {enum.AdminMetricWau, ""}: 9, {enum.AdminMetricMau, ""}: 20,
		{enum.AdminMetricDau, "ios"}: 3, {enum.AdminMetricSignUps, ""}: 3, {enum.AdminMetricSignUps, "ios"}: 2,
		{enum.AdminMetricOnboardingCompletions, ""}: 2,
	}
	if len(vals) != len(want) {
		t.Fatalf("values = %v, want %v", vals, want)
	}
	for k, v := range want {
		if vals[k] != v {
			t.Errorf("%v = %v, want %v", k, vals[k], v)
		}
	}

	// without snapshots only the day's own counts are made
	got, err = uc.Run(context.Background(), day, false)
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range got {
		if v.Metric == enum.AdminMetricDau || v.Metric == enum.AdminMetricWau || v.Metric == enum.AdminMetricMau {
			t.Errorf("snapshot metric %s in a non-snapshot run", v.Metric)
		}
	}
}
