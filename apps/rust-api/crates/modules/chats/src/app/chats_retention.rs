use chrono::TimeDelta;
use rb_infra_queue::{JobError, JobResult};

use super::UseCases;
use crate::domain::{RETENTION_BATCH, RETENTION_DAYS, UNSENT_RETENTION_DAYS};
use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_kernel_db::{Conn, DbError};

use crate::domain::Message;

/// What the retention job needs from storage (Go `ChatsRetentionStore`).
#[async_trait]
pub trait RetentionStore: Send + Sync {
    /// Up to `limit` messages unsent before `cutoff` and not scrubbed yet.
    async fn unsent_to_scrub(
        &self,
        conn: Conn<'_>,
        cutoff: DateTime<Utc>,
        limit: i64,
    ) -> Result<Vec<Message>, DbError>;
    /// Clears the content of the messages and sets `scrubbed_at`.
    async fn scrub_messages(
        &self,
        conn: Conn<'_>,
        ids: &[String],
        at: DateTime<Utc>,
    ) -> Result<(), DbError>;
    /// Up to `limit` conversations closed before `cutoff`.
    async fn closed_before(
        &self,
        conn: Conn<'_>,
        cutoff: DateTime<Utc>,
        limit: i64,
    ) -> Result<Vec<String>, DbError>;
    /// The photo file ids of the conversations' messages.
    async fn message_files(
        &self,
        conn: Conn<'_>,
        conversation_ids: &[String],
    ) -> Result<Vec<String>, DbError>;
    /// Hard-deletes conversations (members and messages cascade).
    async fn delete_conversations(&self, conn: Conn<'_>, ids: &[String]) -> Result<(), DbError>;
}

fn retry(e: impl std::fmt::Display) -> JobError {
    JobError::retry(e.to_string())
}

impl UseCases {
    /// The run of `housekeeping.chats-retention`, daily: purges closed conversations (CHA-27), then
    /// scrubs unsent content (CHA-93), one batch of each a run. Idempotent: a tick can run twice.
    pub async fn run_chats_retention(&self) -> JobResult {
        let purged = self.purge_closed().await?;
        let scrubbed = self.scrub_unsent().await?;
        if purged + scrubbed > 0 {
            tracing::info!(
                purged_conversations = purged,
                scrubbed_messages = scrubbed,
                "chats: retention"
            );
        }
        Ok(())
    }

    /// CHA-93: unsent content older than 180 days is cleared and its file released; evidence
    /// snapshots taken before keep their own copy.
    async fn scrub_unsent(&self) -> Result<usize, JobError> {
        let now = self.clock.now();
        let cutoff = now - TimeDelta::days(UNSENT_RETENTION_DAYS);
        let rows = self
            .repo
            .unsent_to_scrub(self.db.conn(), cutoff, RETENTION_BATCH)
            .await
            .map_err(retry)?;
        if rows.is_empty() {
            return Ok(0);
        }
        let mut ids = Vec::with_capacity(rows.len());
        for m in &rows {
            ids.push(m.id.clone());
            if let Some(file_id) = m.photo_file_id.as_deref() {
                self.consumers.files.release(file_id).await.map_err(retry)?;
            }
        }
        self.repo
            .scrub_messages(self.db.conn(), &ids, now)
            .await
            .map_err(retry)?;
        Ok(ids.len())
    }

    /// CHA-27: hard-deletes conversations closed more than 180 days ago, and releases their photo
    /// files.
    async fn purge_closed(&self) -> Result<usize, JobError> {
        let cutoff = self.clock.now() - TimeDelta::days(RETENTION_DAYS);
        let ids = self
            .repo
            .closed_before(self.db.conn(), cutoff, RETENTION_BATCH)
            .await
            .map_err(retry)?;
        if ids.is_empty() {
            return Ok(0);
        }
        let files = self
            .repo
            .message_files(self.db.conn(), &ids)
            .await
            .map_err(retry)?;
        for f in &files {
            self.consumers.files.release(f).await.map_err(retry)?;
        }
        self.repo
            .delete_conversations(self.db.conn(), &ids)
            .await
            .map_err(retry)?;
        Ok(ids.len())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: run_chats_retention purges conversations closed over 180 days ago (files released) then scrubs unsent content over 180 days old, 500 rows per step, idempotent"]
    fn run_chats_retention_windows() {}
}
