//! `adminReportQueue` (Go `biz/report_queue.go`, MOD-31): auto-hidden targets first, then urgent, then
//! the target's open reports, low-trust last, oldest first.

use rb_kernel_core::paging::PageInput;
use rb_kernel_core::{AppError, Page};

use super::reports::{offset_of, offset_page};
use super::{ReportItem, UseCases};
use crate::domain::OPEN_REPORT_STATUSES;

impl UseCases {
    /// One page; an empty `status` means open (OPEN and IN_REVIEW).
    pub async fn admin_report_queue(
        &self,
        status: &str,
        reason: &str,
        input: PageInput,
    ) -> Result<Page<ReportItem>, AppError> {
        let offset = offset_of(&input)?;
        let size = input.size();
        let statuses: Vec<String> = if status.is_empty() {
            OPEN_REPORT_STATUSES
                .iter()
                .map(|s| (*s).to_owned())
                .collect()
        } else {
            vec![status.to_owned()]
        };
        let rows = self
            .consumers
            .reports
            .report_queue(
                self.db.conn(),
                &statuses,
                reason,
                offset,
                input.fetch_limit() as i64,
            )
            .await?;
        let has_next = rows.len() > size;
        let data = self.report_items(&rows[..rows.len().min(size)]).await?;
        offset_page(data, has_next, &input, offset)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: queue order, status and reason filters, offset cursor paging"]
    fn admin_report_queue_rules() {}
}
