//! `adminModerationQueueCounts` (Go `biz/queue_counts.go`, MOD-92): the numbers of the admin home and
//! the queue tabs.

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::ReportStatus;

use super::UseCases;

/// A report count per status.
#[derive(Debug, Clone, PartialEq)]
pub struct StatusCount {
    pub status: String,
    pub count: i64,
}

/// The numbers of MOD-92.
#[derive(Debug, Clone, PartialEq)]
pub struct QueueCountsView {
    pub reports_by_status: Vec<StatusCount>,
    pub auto_hidden: i64,
    pub oldest_open_report_at: Option<DateTime<Utc>>,
    pub my_claims: i64,
    pub open_flags: i64,
    pub pending_appeals: i64,
}

impl UseCases {
    /// Counts the queues and the caller's live claims.
    pub async fn admin_moderation_queue_counts(
        &self,
        moderator_id: &str,
    ) -> Result<QueueCountsView, AppError> {
        let conn = self.db.conn();
        let reports = self.consumers.reports.counts(conn).await?;
        let pending_appeals = self.repo.pending_appeals(self.db.conn()).await?;
        let my_claims = self
            .repo
            .count_live_claims(self.db.conn(), moderator_id, self.clock.now())
            .await?;
        Ok(QueueCountsView {
            reports_by_status: ReportStatus::ALL
                .iter()
                .map(|s| StatusCount {
                    status: s.as_str().to_owned(),
                    count: reports
                        .reports_by_status
                        .get(s.as_str())
                        .copied()
                        .unwrap_or(0),
                })
                .collect(),
            auto_hidden: reports.auto_hidden,
            oldest_open_report_at: reports.oldest_open_report_at,
            my_claims,
            open_flags: reports.open_flags,
            pending_appeals,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: counts per report status, auto-hidden, open flags, pending appeals and the caller's live claims"]
    fn admin_moderation_queue_counts_rules() {}
}
