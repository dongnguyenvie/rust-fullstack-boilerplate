use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_db::{Conn, DbError};
use serde_json::{Value, json};

use super::ChatsProvider;

/// One message of the export file (`messages.json`, ACC-141), a file format like an event payload;
/// `recipient_id` lets the export name the recipient by first name.
#[derive(Debug, Clone, PartialEq)]
pub struct ExportMessage {
    pub id: String,
    pub conversation_id: String,
    pub recipient_id: String,
    pub kind: String,
    pub text: Option<String>,
    pub sent_at: DateTime<Utc>,
}

impl ExportMessage {
    /// The row of `messages.json`, keys as Go (`recipientId` is left out).
    pub fn row(&self) -> Value {
        json!({
            "id": self.id,
            "conversationId": self.conversation_id,
            "kind": self.kind,
            "text": self.text,
            "sentAt": self.sent_at,
        })
    }
}

/// What the export needs from storage.
#[async_trait]
pub trait ExportStore: Send + Sync {
    /// The messages the member sent that are neither deleted nor unsent, oldest first; only a text
    /// message carries its text.
    async fn export(&self, conn: Conn<'_>, user_id: &str) -> Result<Vec<ExportMessage>, DbError>;
}

impl ChatsProvider {
    /// The messages part of the member's data export (ACC-141).
    pub async fn export(&self, user_id: &str) -> Result<Vec<ExportMessage>, AppError> {
        Ok(self.repo.export(self.db.conn(), user_id).await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: export lists own live messages oldest first, text only for TEXT, names the recipient"]
    fn export_messages() {}
}
