//! `adminMetrics` (Go `biz/report_metrics.go`, ADM-44..46): the nightly `daily_metrics` rows for
//! the range and the equally long range before it, never the live tables.

use std::collections::{BTreeMap, HashMap};

use chrono::NaiveDate;
use rb_kernel_core::enums::{AdminMetric, DevicePlatform, MetricAggregation, PermissionKey};
use rb_kernel_core::{AppError, codes};
use rb_mod_admin_port::grants;

use super::metrics::{
    DATE_LAYOUT, METRICS_MAX_RANGE_DAYS, METRICS_TIME_ZONE, MetricPoint, MetricResult,
    MetricSeries, Metrics, MetricsQuery, MetricsReport, StoredMetric, aggregation_of, date_range,
    dimensions_of, has_platform, zone_date,
};

fn invalid_range() -> AppError {
    AppError::bad_request(
        codes::INVALID_RANGE,
        "range is empty, in the future or longer than 366 days",
    )
}

impl Metrics {
    /// Builds the dashboard for the range. Revenue needs `revenue:read` on top of `metrics:read`
    /// (ADM-44); `role` is the staff role of the caller.
    pub async fn report_metrics(
        &self,
        role: &str,
        q: MetricsQuery,
    ) -> Result<MetricsReport, AppError> {
        let from = NaiveDate::parse_from_str(&q.from, DATE_LAYOUT);
        let to = NaiveDate::parse_from_str(&q.to, DATE_LAYOUT);
        let (Ok(from), Ok(to)) = (from, to) else {
            return Err(invalid_range());
        };
        let length = (to - from).num_days() + 1;
        let today = zone_date(self.clock.now()).format(DATE_LAYOUT).to_string();
        if !(1..=METRICS_MAX_RANGE_DAYS).contains(&length) || q.to > today {
            return Err(invalid_range());
        }
        // Keep the requested order for the response, without repeats.
        let mut ordered: Vec<AdminMetric> = Vec::with_capacity(q.metrics.len());
        for m in &q.metrics {
            if !ordered.contains(m) {
                ordered.push(*m);
            }
        }
        if ordered.contains(&AdminMetric::Revenue) && !grants(role, PermissionKey::RevenueRead) {
            return Err(AppError::forbidden(codes::PERMISSION_REQUIRED, ""));
        }

        let prev_to = from - chrono::Duration::days(1);
        let prev_from = from - chrono::Duration::days(length);
        let names: Vec<String> = ordered.iter().map(|m| m.as_str().to_owned()).collect();
        let rows = self
            .repo
            .range(
                self.db.conn(),
                &names,
                &prev_from.format(DATE_LAYOUT).to_string(),
                &q.to,
            )
            .await?;
        let mut by_metric: HashMap<String, Vec<StoredMetric>> = HashMap::new();
        for r in rows {
            by_metric.entry(r.metric.clone()).or_default().push(r);
        }
        let days = date_range(from, to);
        let prev_days = date_range(prev_from, prev_to);
        let metrics = ordered
            .iter()
            .map(|m| {
                let rows = by_metric.remove(m.as_str()).unwrap_or_default();
                metric_result(*m, rows, &days, &prev_days, q.platform)
            })
            .collect();
        Ok(MetricsReport {
            time_zone: METRICS_TIME_ZONE.to_owned(),
            from: q.from,
            to: q.to,
            previous_from: prev_from.format(DATE_LAYOUT).to_string(),
            previous_to: prev_to.format(DATE_LAYOUT).to_string(),
            metrics,
        })
    }
}

fn metric_result(
    m: AdminMetric,
    rows: Vec<StoredMetric>,
    days: &[String],
    prev_days: &[String],
    platform: Option<DevicePlatform>,
) -> MetricResult {
    let agg = aggregation_of(m);
    let applied = platform.is_some() && has_platform(m);
    let platform_key = match platform {
        Some(p) if applied => format!("platform:{}", p.as_str()),
        _ => String::new(),
    };
    let mut groups: BTreeMap<String, Vec<StoredMetric>> = BTreeMap::new();
    for r in rows {
        if applied && r.dimension_key != platform_key {
            continue;
        }
        groups.entry(r.dimension_key.clone()).or_default().push(r);
    }
    // The filtered platform keeps its (empty) series so the tile still shows 0.
    if applied {
        groups.entry(platform_key.clone()).or_default();
    } else if m != AdminMetric::Revenue {
        groups.entry(String::new()).or_default();
    }
    let series = groups
        .into_iter()
        .map(|(key, list)| {
            let values: HashMap<&str, f64> =
                list.iter().map(|r| (r.date.as_str(), r.value)).collect();
            let dimensions = match list.first() {
                Some(r) => r.dimensions.clone(),
                None => dimensions_of(&key),
            };
            let points = days
                .iter()
                .map(|d| MetricPoint {
                    date: d.clone(),
                    value: values.get(d.as_str()).copied().unwrap_or(0.0),
                })
                .collect();
            MetricSeries {
                primary: key == platform_key,
                value: aggregate(agg, days, &values),
                previous_value: aggregate(agg, prev_days, &values),
                dimension_key: key,
                dimensions,
                points,
            }
        })
        .collect();
    MetricResult {
        metric: m,
        aggregation: agg,
        platform_applied: applied,
        series,
    }
}

/// Looks only at days that have an aggregate, so a day not yet computed does not read as 0.
fn aggregate(agg: MetricAggregation, days: &[String], values: &HashMap<&str, f64>) -> f64 {
    let present: Vec<f64> = days
        .iter()
        .filter_map(|d| values.get(d.as_str()).copied())
        .collect();
    let Some(last) = present.last() else {
        return 0.0;
    };
    let sum: f64 = present.iter().sum();
    match agg {
        MetricAggregation::Last => *last,
        MetricAggregation::Average => sum / present.len() as f64,
        MetricAggregation::Sum => sum,
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: report_metrics refuses an empty, future or over-366-day range with INVALID_RANGE and REVENUE without revenue:read with PERMISSION_REQUIRED"]
    fn report_range_rules() {}

    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: metric_result keeps the filtered platform series empty, adds an empty total, aggregates only present days (sum / average / last)"]
    fn report_series_rules() {}
}
