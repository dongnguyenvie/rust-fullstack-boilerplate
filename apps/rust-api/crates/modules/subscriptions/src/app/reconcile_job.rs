//! `subscriptions.reconcile` (SUB-14, Go `biz/reconcile_subscriptions.go`): every 6 hours every
//! live transaction is refreshed from its store, so a missed notification is caught up.

use rb_infra_queue::{JobError, JobResult};
use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::constants::RECONCILE_PAGE;

impl UseCases {
    /// The job handler.
    pub async fn run_reconcile(&self) -> JobResult {
        self.reconcile()
            .await
            .map(|_| ())
            .map_err(|e| JobError::Retry(e.to_string()))
    }

    /// Refreshes every live transaction; returns how many were refreshed. A failure is logged and
    /// skipped.
    pub async fn reconcile(&self) -> Result<usize, AppError> {
        let mut count = 0;
        let mut after = String::new();
        loop {
            let page = self
                .repo
                .live_transactions(self.db.conn(), &after, RECONCILE_PAGE)
                .await?;
            for t in &page {
                if let Err(err) = self.refresh(t).await {
                    tracing::warn!(
                        store = %t.store,
                        transaction = %t.id,
                        err = %err,
                        "subscriptions: reconcile failed"
                    );
                    continue;
                }
                count += 1;
            }
            match page.last() {
                Some(last) if page.len() as i64 >= RECONCILE_PAGE => after = last.id.clone(),
                _ => return Ok(count),
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: reconcile pages the ACTIVE, GRACE and ON_HOLD transactions by id, refreshes each and skips a failure"]
    fn reconcile_pages() {}
}
