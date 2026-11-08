//! The listeners of the module (Go `biz/purge_member.go`).

use rb_infra_queue::{JobError, JobResult};

use super::UseCases;

impl UseCases {
    /// `users.purged` (P2.7 / ACC-61): the member's blocks go with the account. Reports and
    /// evidence stay for moderation. Idempotent (ENG-474).
    pub async fn on_user_purged(&self, user_id: &str) -> JobResult {
        self.core
            .repo()
            .delete_blocks_of(self.db.conn(), user_id)
            .await
            .map_err(|e| JobError::retry(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: users.purged deletes the blocks the member is part of, either way; a redelivery is a no-op"]
    fn purge_member() {}
}
