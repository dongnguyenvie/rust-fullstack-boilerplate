//! `admin.metrics-daily` (Go `biz/metrics_daily.go`, ADM-41).

use rb_infra_queue::{JobError, JobResult};

use super::metrics::{DATE_LAYOUT, Metrics};

impl Metrics {
    /// Aggregates yesterday with its snapshots and rewrites the day before. Idempotent: a tick
    /// can run twice (ENG-486).
    pub async fn run_metrics_daily(&self) -> JobResult {
        let day = self.yesterday();
        self.compute_day(&day.format(DATE_LAYOUT).to_string(), true)
            .await
            .map_err(|e| JobError::retry(e.to_string()))?;
        let before = day - chrono::Duration::days(1);
        self.compute_day(&before.format(DATE_LAYOUT).to_string(), false)
            .await
            .map_err(|e| JobError::retry(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered on Postgres by crates/app/tests/admin_flows.rs (RB-4.7): job: run_metrics_daily stores yesterday with snapshots and rewrites the day before without them; a second run changes nothing"]
    fn metrics_daily_job() {}
}
