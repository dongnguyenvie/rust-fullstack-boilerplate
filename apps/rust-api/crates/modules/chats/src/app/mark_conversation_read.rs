use chrono::{DateTime, Utc};
use rb_kernel_core::{AppError, ids};

use super::UseCases;
use crate::domain::errors::not_found;

/// A member's read position (CHA-17).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReadReceipt {
    pub conversation_id: String,
    pub user_id: String,
    pub last_read_message_id: Option<String>,
    pub last_read_at: Option<DateTime<Utc>>,
}

impl UseCases {
    /// CHA-17: moves the caller's read position forward only; both members' open apps get the
    /// receipt. `message_id` must be a message the caller sees, else `NOT_FOUND`.
    pub async fn mark_conversation_read(
        &self,
        user_id: &str,
        conversation_id: &str,
        message_id: &str,
    ) -> Result<ReadReceipt, AppError> {
        let access = self.access(conversation_id, user_id).await?;
        if !ids::valid(message_id)
            || !self
                .repo
                .visible_message(self.db.conn(), conversation_id, message_id, user_id)
                .await?
        {
            return Err(not_found());
        }
        let now = self.clock.now();
        let moved = self
            .repo
            .advance_read(self.db.conn(), conversation_id, user_id, message_id, now)
            .await?;
        let receipt = if moved {
            ReadReceipt {
                conversation_id: conversation_id.to_owned(),
                user_id: user_id.to_owned(),
                last_read_message_id: Some(message_id.to_owned()),
                last_read_at: Some(now),
            }
        } else {
            let current = self
                .repo
                .member(self.db.conn(), conversation_id, user_id)
                .await?
                .ok_or_else(not_found)?;
            ReadReceipt {
                conversation_id: current.conversation_id,
                user_id: current.user_id,
                last_read_message_id: current.last_read_message_id,
                last_read_at: current.last_read_at,
            }
        };
        if moved {
            for uid in [user_id, access.other.as_str()] {
                self.announcer.conversation_read(uid, &receipt).await;
            }
        }
        Ok(receipt)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: mark_conversation_read moves forward only, NOT_FOUND for a message the caller cannot see, announces to both members only when moved"]
    fn mark_conversation_read_rules() {}
}
