package biz

import (
	"context"
	"slices"
	"sort"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/module/admin/model"
)

// ReportMetricsStore reads the daily_metrics rows.
type ReportMetricsStore interface {
	// Range returns the rows of metrics with date in [from, to] (YYYY-MM-DD).
	Range(ctx context.Context, metrics []string, from, to string) ([]StoredMetric, error)
}

// MetricsQuery is the input of adminMetrics.
type MetricsQuery struct {
	From     string
	To       string
	Metrics  []enum.AdminMetric
	Platform enum.DevicePlatform
}

// MetricPoint is one day of a series.
type MetricPoint struct {
	Date  string
	Value float64
}

// MetricSeries is one dimension of a metric.
type MetricSeries struct {
	DimensionKey  string
	Dimensions    map[string]string
	Primary       bool
	Value         float64
	PreviousValue float64
	Points        []MetricPoint
}

// MetricResult is one requested metric.
type MetricResult struct {
	Metric          enum.AdminMetric
	Aggregation     enum.MetricAggregation
	PlatformApplied bool
	Series          []MetricSeries
}

// MetricsReport is the result of adminMetrics.
type MetricsReport struct {
	TimeZone     string
	From         string
	To           string
	PreviousFrom string
	PreviousTo   string
	Metrics      []MetricResult
}

// ReportMetrics reads the nightly daily_metrics rows, never the live tables (ADM-44..46).
type ReportMetrics struct {
	store ReportMetricsStore
	d     Deps
}

// NewReportMetrics returns the use case.
func NewReportMetrics(store ReportMetricsStore, d Deps) *ReportMetrics {
	return &ReportMetrics{store: store, d: d}
}

// Run builds the dashboard for the range. Revenue needs revenue:read on top of metrics:read
// (ADM-44).
func (u *ReportMetrics) Run(ctx context.Context, a reqctx.Admin, q MetricsQuery) (MetricsReport, error) {
	loc, err := metricsZone()
	if err != nil {
		return MetricsReport{}, apperror.Internal(err)
	}
	from, errFrom := time.Parse(dateLayout, q.From)
	to, errTo := time.Parse(dateLayout, q.To)
	if errFrom != nil || errTo != nil {
		return MetricsReport{}, model.InvalidRange()
	}
	length := int(to.Sub(from).Hours()/24) + 1
	today := u.d.Clock.Now().In(loc).Format(dateLayout)
	if length < 1 || length > model.MetricsMaxRangeDays || q.To > today {
		return MetricsReport{}, model.InvalidRange()
	}
	metrics := slices.Compact(slices.Sorted(slices.Values(q.Metrics)))
	// Keep the requested order for the response.
	ordered := make([]enum.AdminMetric, 0, len(metrics))
	for _, m := range q.Metrics {
		if slices.Contains(metrics, m) && !slices.Contains(ordered, m) {
			ordered = append(ordered, m)
		}
	}
	if slices.Contains(ordered, enum.AdminMetricRevenue) &&
		!enum.RoleName(a.Role).Grants(enum.PermissionKeyRevenueRead) {
		return MetricsReport{}, apperror.Forbidden(apperror.CodePermissionRequired, "")
	}

	prevTo := from.AddDate(0, 0, -1)
	prevFrom := from.AddDate(0, 0, -length)
	names := make([]string, len(ordered))
	for i, m := range ordered {
		names[i] = string(m)
	}
	rows, err := u.store.Range(ctx, names, prevFrom.Format(dateLayout), q.To)
	if err != nil {
		return MetricsReport{}, apperror.Internal(err)
	}
	byMetric := map[string][]StoredMetric{}
	for _, r := range rows {
		byMetric[r.Metric] = append(byMetric[r.Metric], r)
	}
	days := dateRange(from, to)
	prevDays := dateRange(prevFrom, prevTo)
	report := MetricsReport{
		TimeZone: model.MetricsTimeZone, From: q.From, To: q.To,
		PreviousFrom: prevFrom.Format(dateLayout), PreviousTo: prevTo.Format(dateLayout),
		Metrics: make([]MetricResult, 0, len(ordered)),
	}
	for _, m := range ordered {
		report.Metrics = append(report.Metrics, metricResult(m, byMetric[string(m)], days, prevDays, q.Platform))
	}
	return report, nil
}

func metricResult(m enum.AdminMetric, rows []StoredMetric, days, prevDays []string, platform enum.DevicePlatform) MetricResult {
	agg := metricAggregation[m]
	applied := platform != "" && slices.Contains(platformMetrics, m)
	platformKey := ""
	if applied {
		platformKey = "platform:" + string(platform)
	}
	groups := map[string][]StoredMetric{}
	for _, r := range rows {
		if applied && r.DimensionKey != platformKey {
			continue
		}
		groups[r.DimensionKey] = append(groups[r.DimensionKey], r)
	}
	// The filtered platform keeps its (empty) series so the tile still shows 0.
	if applied {
		if _, ok := groups[platformKey]; !ok {
			groups[platformKey] = nil
		}
	} else if m != enum.AdminMetricRevenue {
		if _, ok := groups[""]; !ok {
			groups[""] = nil
		}
	}
	keys := make([]string, 0, len(groups))
	for k := range groups {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	series := make([]MetricSeries, 0, len(keys))
	for _, k := range keys {
		list := groups[k]
		values := make(map[string]float64, len(list))
		for _, r := range list {
			values[r.Date] = r.Value
		}
		dims := dimensionsOf(k)
		if len(list) > 0 && list[0].Dimensions != nil {
			dims = list[0].Dimensions
		}
		points := make([]MetricPoint, len(days))
		for i, d := range days {
			points[i] = MetricPoint{Date: d, Value: values[d]}
		}
		series = append(series, MetricSeries{
			DimensionKey: k, Dimensions: dims, Primary: k == platformKey,
			Value: aggregate(agg, days, values), PreviousValue: aggregate(agg, prevDays, values), Points: points,
		})
	}
	return MetricResult{Metric: m, Aggregation: agg, PlatformApplied: applied, Series: series}
}

// aggregate looks only at days that have an aggregate, so a day not yet computed does not read as 0.
func aggregate(agg enum.MetricAggregation, days []string, values map[string]float64) float64 {
	var present []float64
	for _, d := range days {
		if v, ok := values[d]; ok {
			present = append(present, v)
		}
	}
	if len(present) == 0 {
		return 0
	}
	if agg == enum.MetricAggregationLast {
		return present[len(present)-1]
	}
	var sum float64
	for _, v := range present {
		sum += v
	}
	if agg == enum.MetricAggregationAverage {
		return sum / float64(len(present))
	}
	return sum
}
