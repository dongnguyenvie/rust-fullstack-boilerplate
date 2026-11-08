//! `rb_mod_notifications` consumes the conversations of the chats module (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_notifications::Chats;

/// No conversation until the chats module is ported: every message push is skipped (nothing
/// sends one before RB-7.4 either).
pub struct NotificationsChats;

#[async_trait]
impl Chats for NotificationsChats {
    // TODO(RB-7.4): whether the conversation exists and is open, through the chats port.
    async fn conversation_open(&self, _conversation_id: &str) -> Result<Option<bool>, AppError> {
        Ok(None)
    }

    // TODO(RB-7.5): whether the member has the conversation on screen, through the chats port.
    async fn is_viewing(&self, _user_id: &str, _conversation_id: &str) -> bool {
        false
    }

    // TODO(RB-7.5): the member's unread messages, through the chats port.
    async fn unread_messages(&self, _user_id: &str) -> Result<i64, AppError> {
        Ok(0)
    }
}
