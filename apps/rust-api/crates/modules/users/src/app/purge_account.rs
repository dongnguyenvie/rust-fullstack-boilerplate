use chrono::{DateTime, Utc};
use rb_infra_queue::{EnqueueOptions, JobError, JobResult, QueueExt};
use rb_infra_storage::StorageError;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_users_port::Purged;

use super::UseCases;
use crate::domain::jobs::{
    PURGE_ACCOUNT, PurgeAccountPayload, REVOKE_APPLE_GRANT, RevokeAppleGrantPayload, purge_job_id,
};

/// A failed attempt is retried with the job's backoff (Go returns the error).
pub(super) fn retry(e: AppError) -> JobError {
    JobError::retry(e.to_string())
}

impl UseCases {
    /// The delayed `users.purge-account` job at `at`, with the id a restore cancels; the job
    /// re-checks the row, so a stale one is harmless (Go `schedulePurge`).
    pub(super) async fn schedule_purge(
        &self,
        user_id: &str,
        at: DateTime<Utc>,
    ) -> Result<(), AppError> {
        let delay = (at - self.clock.now()).to_std().unwrap_or_default();
        let payload = PurgeAccountPayload {
            user_id: user_id.to_owned(),
        };
        self.jobs
            .enqueue_json(
                PURGE_ACCOUNT,
                &payload,
                EnqueueOptions::new()
                    .delay(delay)
                    .dedupe_id(purge_job_id(user_id, at)),
            )
            .await
            .map(|_| ())
            .map_err(AppError::internal)
    }

    /// Queues the Apple revoke so a failing Apple call is retried and never blocks (ACC-63).
    pub(super) async fn schedule_apple_revoke(&self, refresh_token_enc: &str, client_id: &str) {
        let payload = RevokeAppleGrantPayload {
            refresh_token_enc: refresh_token_enc.to_owned(),
            client_id: client_id.to_owned(),
        };
        if let Err(e) = self
            .jobs
            .enqueue_json(REVOKE_APPLE_GRANT, &payload, EnqueueOptions::new())
            .await
        {
            tracing::warn!(error = %e, "apple revoke enqueue failed");
        }
    }

    /// Queues the purge and gives an Apple grant back (Go `afterDeletion`). Failures are logged:
    /// the hourly sweep re-enqueues the purge (ACC-108).
    pub(super) async fn after_deletion(&self, user_id: &str, purge_at: DateTime<Utc>) {
        if let Err(e) = self.schedule_purge(user_id, purge_at).await {
            tracing::warn!(user_id, error = %e, "users: purge not scheduled");
        }
        match self.consumers.accounts.apple_grant_of(user_id).await {
            Ok(Some(g)) => {
                self.schedule_apple_revoke(&g.refresh_token_enc, &g.client_id)
                    .await
            }
            Ok(None) => {}
            Err(e) => tracing::warn!(error = %e, "users: apple grant lookup failed"),
        }
    }

    /// The run of `users.purge-account`, 30 days after deletion (ACC-61). The users row stays as an
    /// anonymised tombstone so reports, ban-list entries and audit rows keep their reference;
    /// modules owning other member data listen to `users.purged`. Idempotent: a retry finds the
    /// member purged or finishes the rest.
    pub async fn run_purge_account(&self, payload: PurgeAccountPayload) -> JobResult {
        let now = self.clock.now();
        let id = payload.user_id;
        let Some(m) = self
            .repo
            .find_user(self.db.conn(), &id)
            .await
            .map_err(|e| retry(e.into()))?
        else {
            return Ok(());
        };
        // Restored, already purged, or never deleted: nothing to do.
        let Some(purge_after) = m.purge_after else {
            return Ok(());
        };
        if m.status != "DELETED" || m.purged_at.is_some() {
            return Ok(());
        }
        if purge_after > now {
            // Ran early (deleted, restored and deleted again): wait for the current date.
            return self.schedule_purge(&m.id, purge_after).await.map_err(retry);
        }
        // Storage first: once the rows are gone nothing points at the objects any more.
        self.delete_export_files(&m.id).await.map_err(retry)?;
        // ACC-61: `users.purged` commits with the purge, so a crash never leaves the other
        // modules' rows behind.
        let mut tx = self.db.begin().await.map_err(|e| retry(e.into()))?;
        if let Err(e) = self.purge_in(&mut tx, &m.id, now).await {
            let _ = tx.rollback().await;
            return Err(retry(e));
        }
        tx.commit().await.map_err(|e| retry(e.into()))?;
        tracing::info!(user_id = %m.id, "account_purged");
        Ok(())
    }

    async fn purge_in(
        &self,
        tx: &mut Tx<'_>,
        id: &str,
        now: DateTime<Utc>,
    ) -> Result<(), AppError> {
        self.consumers.accounts.purge_member(tx.conn(), id).await?;
        self.repo.purge_user(tx.conn(), id, now).await?;
        self.publish_purged(
            tx,
            &Purged {
                user_id: id.to_owned(),
            },
        )
        .await
    }

    /// Removes every export file of the member before the purge drops the rows.
    async fn delete_export_files(&self, user_id: &str) -> Result<(), AppError> {
        for key in self
            .repo
            .export_storage_keys(self.db.conn(), user_id)
            .await?
        {
            match self.storage.delete(&key).await {
                Ok(()) | Err(StorageError::NotFound) => {}
                Err(e) => return Err(AppError::internal(e)),
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::app::testing::*;
    #[test]
    #[ignore = "test ticket: job: run_purge_account tombstones the row, drops data_exports and publishes users.purged in one transaction; no-op when restored or purged; reschedules when early; retry finishes"]
    fn purge_account_job() {}

    #[tokio::test]
    async fn schedule_purge_payload() {
        use chrono::TimeDelta;
        use rb_kernel_core::Clock;
        let h = Harness::new();
        let at = h.clock.now() + TimeDelta::days(30);
        h.cases.schedule_purge("u1", at).await.unwrap();
        let jobs = h.queue.jobs.lock().unwrap();
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].name, "users.purge-account");
        assert_eq!(jobs[0].payload, serde_json::json!({"userId": "u1"}));
        assert_eq!(
            jobs[0].dedupe_id.as_deref(),
            Some(format!("purge:u1:{}", at.timestamp_millis()).as_str())
        );
        assert_eq!(
            jobs[0].delay,
            Some(std::time::Duration::from_secs(30 * 86400))
        );
    }
}
