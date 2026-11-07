use chrono::TimeDelta;
use rb_infra_queue::JobResult;

use super::UseCases;
use super::purge_account::retry;

/// How many overdue purges one sweep re-enqueues (Go `OverduePurges` limit).
const SWEEP_LIMIT: i64 = 500;

impl UseCases {
    /// The run of `users.purge-sweep`, hourly (ACC-108): re-enqueues the purges lost by the queue
    /// (restart, retries used up) for accounts past `purge_after` by more than an hour. A duplicate
    /// is harmless.
    pub async fn run_purge_sweep(&self) -> JobResult {
        let before = self.clock.now() - TimeDelta::hours(1);
        let overdue = self
            .repo
            .overdue_purges(self.db.conn(), before, SWEEP_LIMIT)
            .await
            .map_err(|e| retry(e.into()))?;
        let mut n = 0;
        for (id, purge_after) in overdue {
            self.schedule_purge(&id, purge_after).await.map_err(retry)?;
            n += 1;
        }
        if n > 0 {
            tracing::info!(count = n, "purges requeued");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: run_purge_sweep re-enqueues deleted accounts past purge_after by more than an hour, oldest first, at most 500"]
    fn run_purge_sweep_requeues() {}
}
