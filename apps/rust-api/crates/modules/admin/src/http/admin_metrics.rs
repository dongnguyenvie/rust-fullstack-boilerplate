//! `adminMetrics`: `GET /v1/admin/metrics` (ADM-44..46).

use std::collections::BTreeMap;
use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::{AdminMetric, DevicePlatform, PermissionKey};
use rb_kernel_http::{
    AdminAuth, HttpError, HttpResult, Json, Query, ValidationFailed, validate_in,
};
use rb_mod_admin_port::require_permissions;
use serde::de::IntoDeserializer;
use serde::{Deserialize, Deserializer, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use crate::app::{Metrics, MetricsQuery, MetricsReport};

// `AdminMetric` on the wire.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum MetricChoice {
    #[serde(rename = "DAU")]
    Dau,
    #[serde(rename = "WAU")]
    Wau,
    #[serde(rename = "MAU")]
    Mau,
    #[serde(rename = "SIGN_UPS")]
    SignUps,
    #[serde(rename = "ONBOARDING_COMPLETIONS")]
    OnboardingCompletions,
    #[serde(rename = "FIRST_MESSAGES")]
    FirstMessages,
    #[serde(rename = "MESSAGES")]
    Messages,
    #[serde(rename = "REPORTS")]
    Reports,
    #[serde(rename = "BANS")]
    Bans,
    #[serde(rename = "ACTIVE_SUBSCRIPTIONS")]
    ActiveSubscriptions,
    #[serde(rename = "REVENUE")]
    Revenue,
}

impl From<MetricChoice> for AdminMetric {
    fn from(m: MetricChoice) -> Self {
        match m {
            MetricChoice::Dau => Self::Dau,
            MetricChoice::Wau => Self::Wau,
            MetricChoice::Mau => Self::Mau,
            MetricChoice::SignUps => Self::SignUps,
            MetricChoice::OnboardingCompletions => Self::OnboardingCompletions,
            MetricChoice::FirstMessages => Self::FirstMessages,
            MetricChoice::Messages => Self::Messages,
            MetricChoice::Reports => Self::Reports,
            MetricChoice::Bans => Self::Bans,
            MetricChoice::ActiveSubscriptions => Self::ActiveSubscriptions,
            MetricChoice::Revenue => Self::Revenue,
        }
    }
}

// `DevicePlatform` on the wire.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum MetricsPlatformChoice {
    #[serde(rename = "IOS")]
    Ios,
    #[serde(rename = "ANDROID")]
    Android,
    #[serde(rename = "WEB")]
    Web,
}

impl From<MetricsPlatformChoice> for DevicePlatform {
    fn from(p: MetricsPlatformChoice) -> Self {
        match p {
            MetricsPlatformChoice::Ios => Self::Ios,
            MetricsPlatformChoice::Android => Self::Android,
            MetricsPlatformChoice::Web => Self::Web,
        }
    }
}

// The query of `adminMetrics`. An empty value reads as left out; `metrics` is one comma list
// (explode:false). Whether `from` and `to` make a range is the use case's answer (`INVALID_RANGE`).
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct AdminMetricsQuery {
    /// First business day, inclusive (ADM-40)
    #[serde(default, deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = Date, explode = false)]
    #[validate(required)]
    from: Option<String>,
    /// Last business day, inclusive; not after today
    #[serde(default, deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = Date, explode = false)]
    #[validate(required)]
    to: Option<String>,
    /// Comma separated list of metrics
    #[serde(default, deserialize_with = "comma_list")]
    #[param(value_type = Option<Vec<MetricChoice>>, inline, min_items = 1, explode = false, nullable = true)]
    #[validate(length(min = 1))]
    metrics: Vec<MetricChoice>,
    /// Applies to DAU and sign-ups only (ADM-45)
    #[serde(default, deserialize_with = "platform_choice")]
    #[param(value_type = Option<MetricsPlatformChoice>, inline, explode = false)]
    platform: Option<MetricsPlatformChoice>,
}

fn non_empty<'de, D: Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    Ok(Option::<String>::deserialize(d)?.filter(|s| !s.is_empty()))
}

/// A comma list of metrics, empty items skipped.
fn comma_list<'de, D: Deserializer<'de>>(d: D) -> Result<Vec<MetricChoice>, D::Error> {
    String::deserialize(d)?
        .split(',')
        .filter(|v| !v.is_empty())
        .map(|v| MetricChoice::deserialize(v.into_deserializer()))
        .collect()
}

fn platform_choice<'de, D: Deserializer<'de>>(
    d: D,
) -> Result<Option<MetricsPlatformChoice>, D::Error> {
    non_empty(d)?
        .map(|v| MetricsPlatformChoice::deserialize(v.as_str().into_deserializer()))
        .transpose()
}

impl From<AdminMetricsQuery> for MetricsQuery {
    fn from(q: AdminMetricsQuery) -> Self {
        Self {
            from: q.from.unwrap_or_default(),
            to: q.to.unwrap_or_default(),
            metrics: q.metrics.into_iter().map(Into::into).collect(),
            platform: q.platform.map(Into::into),
        }
    }
}

// One day of a series.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = MetricPoint)]
#[serde(deny_unknown_fields)]
pub struct MetricPointBody {
    date: String,
    value: f64,
}

// One dimension of a metric.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = MetricSeries)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MetricSeriesBody {
    /// name:value pairs joined by |; empty for the metric's total
    dimension_key: String,
    dimensions: BTreeMap<String, String>,
    /// The series a KPI tile shows: the total, or the filtered platform's row
    primary: bool,
    /// Period value by the metric's aggregation
    value: f64,
    previous_value: f64,
    /// Every day of the range, 0 where no aggregate exists
    #[schema(nullable = true)]
    points: Vec<MetricPointBody>,
}

// One requested metric.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = MetricResult)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MetricResultBody {
    metric: String,
    aggregation: String,
    /// False when a platform filter was asked but this metric has no platform dimension
    platform_applied: bool,
    #[schema(nullable = true)]
    series: Vec<MetricSeriesBody>,
}

// The response of `adminMetrics`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = MetricsReport)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MetricsReportBody {
    time_zone: String,
    from: String,
    to: String,
    previous_from: String,
    previous_to: String,
    #[schema(nullable = true)]
    metrics: Vec<MetricResultBody>,
}

impl From<MetricsReport> for MetricsReportBody {
    fn from(r: MetricsReport) -> Self {
        Self {
            time_zone: r.time_zone,
            from: r.from,
            to: r.to,
            previous_from: r.previous_from,
            previous_to: r.previous_to,
            metrics: r
                .metrics
                .into_iter()
                .map(|m| MetricResultBody {
                    metric: m.metric.as_str().to_owned(),
                    aggregation: aggregation_str(m.aggregation).to_owned(),
                    platform_applied: m.platform_applied,
                    series: m
                        .series
                        .into_iter()
                        .map(|s| MetricSeriesBody {
                            dimension_key: s.dimension_key,
                            dimensions: s.dimensions,
                            primary: s.primary,
                            value: s.value,
                            previous_value: s.previous_value,
                            points: s
                                .points
                                .into_iter()
                                .map(|p| MetricPointBody {
                                    date: p.date,
                                    value: p.value,
                                })
                                .collect(),
                        })
                        .collect(),
                })
                .collect(),
        }
    }
}

fn aggregation_str(a: rb_kernel_core::enums::MetricAggregation) -> &'static str {
    use rb_kernel_core::enums::MetricAggregation as A;
    match a {
        A::Sum => "SUM",
        A::Average => "AVERAGE",
        A::Last => "LAST",
    }
}

#[utoipa::path(
    get,
    path = "/admin/metrics",
    operation_id = "adminMetrics",
    tag = "admin-metrics",
    summary = "Metrics dashboard (metrics:read; revenue also needs revenue:read)",
    description = "Reads the nightly daily_metrics rows for the range and the equally long range before it.",
    security(("adminBearer" = [])),
    params(AdminMetricsQuery),
    responses((status = 200, description = "OK", body = MetricsReportBody), ValidationFailed)
)]
pub(super) async fn admin_metrics(
    State(cases): State<Arc<Metrics>>,
    AdminAuth(admin): AdminAuth,
    query: Result<Query<AdminMetricsQuery>, HttpError>,
) -> HttpResult<Json<MetricsReportBody>> {
    require_permissions(&admin.role, "adminMetrics", &[PermissionKey::MetricsRead])
        .map_err(|d| d.error())?;
    // A staff member without the permission is refused before the query is read or judged.
    let Query(q) = query?;
    validate_in("query", &q)?;
    let report = cases.report_metrics(&admin.role, q.into()).await?;
    Ok(Json(report.into()))
}
