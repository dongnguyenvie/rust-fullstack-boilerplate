use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_db::{Conn, DbError};

use super::ChatsProvider;

/// The chat activity of a member for the admin console.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ChatStats {
    pub messages_sent: i64,
    pub open_conversations: i64,
    pub closed_conversations: i64,
}

/// What the admin counts need from storage.
#[async_trait]
pub trait CountsStore: Send + Sync {
    /// The messages created in `[start, end)`.
    async fn count_messages(
        &self,
        conn: Conn<'_>,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<i64, DbError>;
    /// The conversations whose first message is in `[start, end)`.
    async fn count_first_messages(
        &self,
        conn: Conn<'_>,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<i64, DbError>;
    /// The chat activity of a member.
    async fn chat_stats(&self, conn: Conn<'_>, user_id: &str) -> Result<ChatStats, DbError>;
}

impl ChatsProvider {
    /// The MESSAGES metric (ADM-40): messages created in `[start, end)`.
    pub async fn messages_between(
        &self,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<i64, AppError> {
        Ok(self.repo.count_messages(self.db.conn(), start, end).await?)
    }

    /// The FIRST_MESSAGES metric (ADM-40): conversations whose first message is in `[start, end)`.
    pub async fn first_messages_between(
        &self,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<i64, AppError> {
        Ok(self
            .repo
            .count_first_messages(self.db.conn(), start, end)
            .await?)
    }

    /// The "chat" section of a member's admin page.
    pub async fn stats(&self, user_id: &str) -> Result<ChatStats, AppError> {
        Ok(self.repo.chat_stats(self.db.conn(), user_id).await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: count_messages and count_first_messages over [start, end), chat_stats open and closed conversations"]
    fn admin_counts_queries() {}
}
