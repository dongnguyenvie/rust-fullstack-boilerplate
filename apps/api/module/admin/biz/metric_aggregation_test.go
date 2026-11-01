package biz

import (
	"testing"

	"api/internal/enum"
)

// ADM-44: every metric the dashboard can ask for has an aggregation, and the dating metrics are gone.
func TestMetricAggregationCoversEveryMetric(t *testing.T) {
	for _, m := range enum.AdminMetricValues {
		if _, ok := metricAggregation[m]; !ok {
			t.Errorf("metric %s has no aggregation", m)
		}
	}
	if len(metricAggregation) != len(enum.AdminMetricValues) {
		t.Errorf("aggregation has %d entries for %d metrics", len(metricAggregation), len(enum.AdminMetricValues))
	}
	for _, gone := range []enum.AdminMetric{"SWIPES", "MATCHES"} {
		if _, ok := metricAggregation[gone]; ok {
			t.Errorf("removed metric %s still aggregated", gone)
		}
		for _, m := range enum.AdminMetricValues {
			if m == gone {
				t.Errorf("removed metric %s still in AdminMetricValues", gone)
			}
		}
	}
}
