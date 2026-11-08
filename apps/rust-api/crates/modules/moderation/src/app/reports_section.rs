//! The "reports" block of a member's detail page (Go `biz/reports_section.go`).

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;

use super::{FlagItem, UseCases};
use crate::domain::ReportSummary;

/// A report the member filed against someone else.
#[derive(Debug, Clone, PartialEq)]
pub struct ReportMade {
    pub id: String,
    pub other_user_id: String,
    pub reasons: Vec<String>,
    pub status: String,
    pub resolution: Option<String>,
    pub created_at: DateTime<Utc>,
    pub resolved_at: Option<DateTime<Utc>>,
}

/// The "reports" block: `reports` are against the member, `made` are the ones the member filed.
#[derive(Debug, Clone, PartialEq)]
pub struct ReportsSectionView {
    pub reports: Vec<ReportSummary>,
    pub made: Vec<ReportMade>,
    pub flags: Vec<FlagItem>,
}

const SECTION_SHOWN: i64 = 50;

impl UseCases {
    /// The newest 50 reports by and against a member and the flags on them.
    pub async fn reports_section(&self, user_id: &str) -> Result<ReportsSectionView, AppError> {
        let reports = self
            .consumers
            .reports
            .reports_about(std::slice::from_ref(&user_id.to_owned()), SECTION_SHOWN)
            .await?;
        let made = self
            .consumers
            .reports
            .reports_by(self.db.conn(), user_id, SECTION_SHOWN)
            .await?
            .into_iter()
            .map(|r| ReportMade {
                id: r.id,
                other_user_id: r.reported_id,
                reasons: r.reasons,
                status: r.status,
                resolution: r.resolution,
                created_at: r.created_at,
                resolved_at: r.resolved_at,
            })
            .collect();
        let flags = self
            .consumers
            .flags
            .flags_of(self.db.conn(), user_id, SECTION_SHOWN)
            .await?;
        Ok(ReportsSectionView {
            reports,
            made,
            flags: self.flag_items(&flags).await?,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: newest 50 against, made and flags of a member"]
    fn reports_section_rules() {}
}
