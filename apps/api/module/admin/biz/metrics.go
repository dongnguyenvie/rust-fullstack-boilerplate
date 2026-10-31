package biz

import (
	"context"
	"slices"
	"sort"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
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

// MetricsStore reads and replaces the daily_metrics rows.
type MetricsStore interface {
	// Range returns the rows of metrics with date in [from, to] (YYYY-MM-DD).
	Range(ctx context.Context, metrics []string, from, to string) ([]StoredMetric, error)
	// ReplaceDay deletes the rows of metrics on date and inserts rows, in one transaction.
	ReplaceDay(ctx context.Context, date string, metrics []string, rows []StoredMetric, at time.Time) error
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
	Date  string  `json:"date"`
	Value float64 `json:"value"`
}

// MetricSeries is one dimension of a metric.
type MetricSeries struct {
	DimensionKey  string            `json:"dimensionKey" doc:"name:value pairs joined by |; empty for the metric's total"`
	Dimensions    map[string]string `json:"dimensions"`
	Primary       bool              `json:"primary" doc:"The series a KPI tile shows: the total, or the filtered platform's row"`
	Value         float64           `json:"value" doc:"Period value by the metric's aggregation"`
	PreviousValue float64           `json:"previousValue"`
	Points        []MetricPoint     `json:"points" doc:"Every day of the range, 0 where no aggregate exists"`
}

// MetricResult is one requested metric.
type MetricResult struct {
	Metric          enum.AdminMetric       `json:"metric"`
	Aggregation     enum.MetricAggregation `json:"aggregation"`
	PlatformApplied bool                   `json:"platformApplied" doc:"False when a platform filter was asked but this metric has no platform dimension"`
	Series          []MetricSeries         `json:"series"`
}

// MetricsReport is the body of adminMetrics.
type MetricsReport struct {
	TimeZone     string         `json:"timeZone"`
	From         string         `json:"from"`
	To           string         `json:"to"`
	PreviousFrom string         `json:"previousFrom"`
	PreviousTo   string         `json:"previousTo"`
	Metrics      []MetricResult `json:"metrics"`
}

// Metrics reads the nightly daily_metrics rows, never the live tables (ADM-44..46).
type Metrics struct {
	store MetricsStore
	d     Deps
	loc   *time.Location
}

// NewMetrics returns the dashboard read use case.
func NewMetrics(store MetricsStore, d Deps) (*Metrics, error) {
	loc, err := time.LoadLocation(model.MetricsTimeZone)
	if err != nil {
		return nil, err
	}
	return &Metrics{store: store, d: d, loc: loc}, nil
}

// Report builds the dashboard for the range. Revenue needs revenue:read on top of metrics:read
// (ADM-44).
func (s *Metrics) Report(ctx context.Context, a reqctx.Admin, q MetricsQuery) (MetricsReport, error) {
	from, errFrom := time.Parse(dateLayout, q.From)
	to, errTo := time.Parse(dateLayout, q.To)
	if errFrom != nil || errTo != nil {
		return MetricsReport{}, model.InvalidRange()
	}
	length := int(to.Sub(from).Hours()/24) + 1
	today := s.d.Clock.Now().In(s.loc).Format(dateLayout)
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
	rows, err := s.store.Range(ctx, names, prevFrom.Format(dateLayout), q.To)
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
		report.Metrics = append(report.Metrics, s.result(m, byMetric[string(m)], days, prevDays, q.Platform))
	}
	return report, nil
}

func (s *Metrics) result(m enum.AdminMetric, rows []StoredMetric, days, prevDays []string, platform enum.DevicePlatform) MetricResult {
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

func dateRange(from, to time.Time) []string {
	var out []string
	for d := from; !d.After(to); d = d.AddDate(0, 0, 1) {
		out = append(out, d.Format(dateLayout))
	}
	return out
}
