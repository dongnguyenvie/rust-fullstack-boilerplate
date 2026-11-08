use chrono::Duration as ChronoDuration;
use rb_kernel_core::{AppError, ids};

use super::{MessageView, UseCases};
use crate::domain::UNSEND_WINDOW;
use crate::domain::errors::{not_found, unsend_expired};

impl UseCases {
    /// CHA-90..92: unsends an own message within 15 minutes; unsending twice answers the same.
    pub async fn unsend_message(
        &self,
        user_id: &str,
        message_id: &str,
    ) -> Result<MessageView, AppError> {
        if !ids::valid(message_id) {
            return Err(not_found());
        }
        let m = self
            .repo
            .message(self.db.conn(), message_id)
            .await?
            .filter(|m| m.sender_id == user_id && m.deleted_at.is_none())
            .ok_or_else(not_found)?;
        let access = self.access(&m.conversation_id, user_id).await?;
        if m.unsent_at.is_some() {
            return Ok(self
                .message_view(&m, user_id, access.other_last_read.as_deref())
                .await);
        }
        let now = self.clock.now();
        let window = ChronoDuration::from_std(UNSEND_WINDOW).map_err(AppError::internal)?;
        if now - m.created_at > window {
            return Err(unsend_expired());
        }
        let unsent = self
            .repo
            .mark_unsent(self.db.conn(), &m.id, now)
            .await?
            .ok_or_else(not_found)?;
        let mine = self
            .message_view(&unsent, user_id, access.other_last_read.as_deref())
            .await;
        self.announcer.message_unsent(user_id, &mine).await;
        if unsent.photo_status.as_deref() != Some("PENDING") {
            let theirs = self.message_view(&unsent, &access.other, None).await;
            self.announcer.message_unsent(&access.other, &theirs).await;
        }
        Ok(mine)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: unsend_message own only, 15 minute window, idempotent, pending photo announced to the sender only"]
    fn unsend_message_rules() {}
}
