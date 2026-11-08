//! `sweep-suspension` (Go `biz/end_suspension.go`): ends the suspensions whose job was lost.

use rb_infra_queue::{JobError, JobResult};

use super::UseCases;
use crate::domain::SWEEP_LIMIT;

impl UseCases {
    /// The run of `sweep-suspension`. Idempotent: a tick can run twice (ENG-486).
    pub async fn run_sweep_suspension(&self) -> JobResult {
        let expired = self
            .consumers
            .accounts
            .expired_suspensions(self.clock.now(), SWEEP_LIMIT)
            .await
            .map_err(|e| JobError::retry(e.to_string()))?;
        for user_id in expired {
            if let Err(e) = self.end_suspension(&user_id, None).await {
                tracing::error!(user_id = %user_id, error = %e, "moderation: ending a suspension failed");
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: run_sweep_suspension ends every expired suspension and is idempotent"]
    fn run_sweep_suspension_idempotent() {}
}
