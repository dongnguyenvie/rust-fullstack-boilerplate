use rb_kernel_core::AppError;

use super::{ConversationView, UseCases};
use crate::domain::errors::not_found;

impl UseCases {
    /// One open conversation; `NOT_FOUND` when closed, foreign or blocked (CHA-29).
    pub async fn conversation(
        &self,
        user_id: &str,
        conversation_id: &str,
    ) -> Result<ConversationView, AppError> {
        self.open_view(user_id, conversation_id)
            .await?
            .ok_or_else(not_found)
    }

    /// The view of a conversation of the caller, none when it is closed or the other is out.
    pub(crate) async fn open_view(
        &self,
        user_id: &str,
        conversation_id: &str,
    ) -> Result<Option<ConversationView>, AppError> {
        if !rb_kernel_core::ids::valid(conversation_id) {
            return Ok(None);
        }
        let Some(row) = self
            .repo
            .conversation(self.db.conn(), conversation_id)
            .await?
        else {
            return Ok(None);
        };
        let c = &row.conversation;
        if c.closed_at.is_some() || (c.user_low_id != user_id && c.user_high_id != user_id) {
            return Ok(None);
        }
        Ok(self
            .conversation_views(user_id, std::slice::from_ref(&row))
            .await?
            .into_iter()
            .next())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: conversation is NOT_FOUND when closed, foreign, blocked or the other is inactive"]
    fn conversation_rules() {}
}
