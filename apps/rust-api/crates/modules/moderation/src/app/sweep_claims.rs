//! `moderation.sweep-claims` (Go `biz/sweep_claims.go`): deletes the expired claims (they are already
//! free; this keeps the table small).

use rb_infra_queue::{JobError, JobResult};

use super::UseCases;

impl UseCases {
    /// The run of `sweep-claims`. Idempotent: a tick can run twice (ENG-486).
    pub async fn run_sweep_claims(&self) -> JobResult {
        self.repo
            .sweep_claims(self.db.conn(), self.clock.now())
            .await
            .map_err(|e| JobError::retry(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: run_sweep_claims deletes the claims that expired and keeps the live ones"]
    fn run_sweep_claims_rules() {}
}
