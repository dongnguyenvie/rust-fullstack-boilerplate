//! The run of `notifications.purge-stale-tokens`, daily (Go `biz/purge_stale_tokens.go`, NTF-10):
//! drops the tokens not seen for 90 days.

use chrono::TimeDelta;
use rb_infra_queue::JobResult;

use super::{UseCases, retry};
use crate::domain::constants::TOKEN_STALE_DAYS;

impl UseCases {
    pub async fn run_purge_stale_tokens(&self) -> JobResult {
        let before = self.clock.now() - TimeDelta::days(TOKEN_STALE_DAYS);
        let n = self
            .repo
            .delete_stale_tokens(self.db.conn(), before)
            .await
            .map_err(retry)?;
        if n > 0 {
            tracing::info!(count = n, "stale push tokens purged");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): job: run_purge_stale_tokens drops tokens with last_seen_at older than 90 days and keeps the rest"]
    fn purge_stale_tokens_job() {}
}
