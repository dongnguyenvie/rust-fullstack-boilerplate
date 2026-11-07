use rb_infra_queue::{JobError, JobResult};
use rb_infra_storage::StorageError;

use super::UseCases;

/// How many due exports one run expires (Go `DueExports` limit).
const EXPIRY_LIMIT: i64 = 200;

impl UseCases {
    /// The run of `users.export-expiry`, hourly (ACC-144): expired files are deleted from storage;
    /// the row stays. Idempotent: a tick can run twice (ENG-486).
    pub async fn run_export_expiry(&self) -> JobResult {
        let fail = |e: &dyn std::fmt::Display| JobError::retry(e.to_string());
        let due = self
            .exports_repo
            .due_exports(self.db.conn(), self.clock.now(), EXPIRY_LIMIT)
            .await
            .map_err(|e| fail(&e))?;
        for r in due {
            if let Some(key) = &r.storage_key {
                match self.storage.delete(key).await {
                    Ok(()) | Err(StorageError::NotFound) => {}
                    Err(e) => return Err(fail(&e)),
                }
            }
            self.exports_repo
                .mark_export_expired(self.db.conn(), &r.id)
                .await
                .map_err(|e| fail(&e))?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: run_export_expiry deletes the file of each READY export past expires_at (at most 200) and marks it EXPIRED with the key cleared; a second run is a no-op"]
    fn run_export_expiry_idempotent() {}
}
