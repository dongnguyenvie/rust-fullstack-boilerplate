//! `rb_mod_notifications` consumes the conversations of the chats module (ENG-583).

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_chats::ChatsProvider;
use rb_mod_notifications::Chats;

/// The conversation reads of the chats provider. The viewing and unread reads wait for RB-7.5.
pub struct NotificationsChats {
    chats: Arc<ChatsProvider>,
}

impl NotificationsChats {
    pub fn new(deps: &Deps) -> Self {
        Self {
            chats: rb_mod_chats::provider(deps),
        }
    }
}

#[async_trait]
impl Chats for NotificationsChats {
    async fn conversation_open(&self, conversation_id: &str) -> Result<Option<bool>, AppError> {
        Ok(self
            .chats
            .conversation(conversation_id)
            .await?
            .map(|c| c.closed_at.is_none()))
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
