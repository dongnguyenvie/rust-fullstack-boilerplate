//! `users.purged` (ACC-61, Go `biz/on_user_purged.go`): the purge removes the member's
//! entitlements and store transactions.

use rb_infra_queue::{JobError, JobResult};

use super::UseCases;

impl UseCases {
    /// The listener.
    pub async fn on_user_purged(&self, user_id: &str) -> JobResult {
        let retry = |e: rb_kernel_db::DbError| JobError::Retry(e.to_string());
        let mut tx = self.db.begin().await.map_err(retry)?;
        if let Err(e) = self.repo.purge(tx.conn(), user_id).await {
            let _ = tx.rollback().await;
            return Err(retry(e));
        }
        tx.commit().await.map_err(retry)?;
        self.ent.invalidate(user_id).await;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: listener: users.purged deletes the member's entitlements and store transactions and drops the cached plan"]
    fn on_user_purged() {}
}
