package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

type metricsInput struct {
	From     string              `query:"from" format:"date" doc:"First business day, inclusive (ADM-40)"`
	To       string              `query:"to" format:"date" doc:"Last business day, inclusive; not after today"`
	Metrics  []enum.AdminMetric  `query:"metrics" minItems:"1" enum:"DAU,WAU,MAU,SIGN_UPS,ONBOARDING_COMPLETIONS,SWIPES,MATCHES,FIRST_MESSAGES,MESSAGES,REPORTS,BANS,ACTIVE_SUBSCRIPTIONS,REVENUE" doc:"Repeat the parameter per metric"`
	Platform enum.DevicePlatform `query:"platform" enum:"IOS,ANDROID,WEB" doc:"Applies to DAU and sign-ups only (ADM-45)"`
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

func metricsReportOf(r biz.MetricsReport) MetricsReport {
	out := MetricsReport{
		TimeZone: r.TimeZone, From: r.From, To: r.To, PreviousFrom: r.PreviousFrom, PreviousTo: r.PreviousTo,
		Metrics: make([]MetricResult, len(r.Metrics)),
	}
	for i, m := range r.Metrics {
		series := make([]MetricSeries, len(m.Series))
		for j, s := range m.Series {
			points := make([]MetricPoint, len(s.Points))
			for k, p := range s.Points {
				points[k] = MetricPoint{Date: p.Date, Value: p.Value}
			}
			series[j] = MetricSeries{
				DimensionKey: s.DimensionKey, Dimensions: s.Dimensions, Primary: s.Primary,
				Value: s.Value, PreviousValue: s.PreviousValue, Points: points,
			}
		}
		out.Metrics[i] = MetricResult{
			Metric: m.Metric, Aggregation: m.Aggregation, PlatformApplied: m.PlatformApplied, Series: series,
		}
	}
	return out
}

func (h *Handler) registerAdminMetrics(api huma.API) {
	uc := biz.NewReportMetrics(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminMetrics", Method: http.MethodGet, Path: "/admin/metrics", Tags: []string{tagMetrics},
		Summary:     "Metrics dashboard (metrics:read; revenue also needs revenue:read)",
		Description: "Reads the nightly daily_metrics rows for the range and the equally long range before it.",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyMetricsRead),
	}, func(ctx context.Context, in *metricsInput) (*httpx.Output[MetricsReport], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		r, err := uc.Run(ctx, a, biz.MetricsQuery{From: in.From, To: in.To, Metrics: in.Metrics, Platform: in.Platform})
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(metricsReportOf(r), nil)
	})
}
