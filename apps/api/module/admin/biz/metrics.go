package biz

import (
	"context"
	"sort"
	"strings"
	"sync"
	"time"

	"api/internal/enum"
	"api/module/admin/model"
)

const dateLayout = "2006-01-02"

// Aggregation of each metric's daily values into a KPI tile (ADM-44).
var metricAggregation = map[enum.AdminMetric]enum.MetricAggregation{
	enum.AdminMetricDau:                   enum.MetricAggregationAverage,
	enum.AdminMetricWau:                   enum.MetricAggregationLast,
	enum.AdminMetricMau:                   enum.MetricAggregationLast,
	enum.AdminMetricSignUps:               enum.MetricAggregationSum,
	enum.AdminMetricOnboardingCompletions: enum.MetricAggregationSum,
	enum.AdminMetricSwipes:                enum.MetricAggregationSum,
	enum.AdminMetricMatches:               enum.MetricAggregationSum,
	enum.AdminMetricFirstMessages:         enum.MetricAggregationSum,
	enum.AdminMetricMessages:              enum.MetricAggregationSum,
	enum.AdminMetricReports:               enum.MetricAggregationSum,
	enum.AdminMetricBans:                  enum.MetricAggregationSum,
	enum.AdminMetricActiveSubscriptions:   enum.MetricAggregationLast,
	enum.AdminMetricRevenue:               enum.MetricAggregationSum,
}

// snapshotMetrics can only be measured for the day that just ended (ADM-42).
var snapshotMetrics = []enum.AdminMetric{enum.AdminMetricDau, enum.AdminMetricWau, enum.AdminMetricMau}

// platformMetrics are the metrics the platform filter applies to (ADM-45).
var platformMetrics = []enum.AdminMetric{enum.AdminMetricDau, enum.AdminMetricSignUps}

// metricsZone is the zone of the business days (ADM-40), loaded once.
var metricsZone = sync.OnceValues(func() (*time.Location, error) {
	return time.LoadLocation(model.MetricsTimeZone)
})

// DimensionKey is the canonical `name:value|name:value` in name order; empty for a total.
func DimensionKey(dims map[string]string) string {
	names := make([]string, 0, len(dims))
	for n := range dims {
		names = append(names, n)
	}
	sort.Strings(names)
	parts := make([]string, len(names))
	for i, n := range names {
		parts[i] = n + ":" + dims[n]
	}
	return strings.Join(parts, "|")
}

func dimensionsOf(key string) map[string]string {
	out := map[string]string{}
	if key == "" {
		return out
	}
	for _, pair := range strings.Split(key, "|") {
		name, value, _ := strings.Cut(pair, ":")
		out[name] = value
	}
	return out
}

// StoredMetric is one stored daily aggregate.
type StoredMetric struct {
	Date         string
	Metric       string
	DimensionKey string
	Dimensions   map[string]string
	Value        float64
}

// replaceDayStore replaces the daily_metrics rows of a day.
type replaceDayStore interface {
	// ReplaceDay deletes the rows of metrics on date and inserts rows, in one transaction.
	ReplaceDay(ctx context.Context, date string, metrics []string, rows []StoredMetric, at time.Time) error
}

func dateRange(from, to time.Time) []string {
	var out []string
	for d := from; !d.After(to); d = d.AddDate(0, 0, 1) {
		out = append(out, d.Format(dateLayout))
	}
	return out
}
