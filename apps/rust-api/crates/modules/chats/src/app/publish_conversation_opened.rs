use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_chats_port::{CONVERSATION_OPENED, ConversationOpened};

use super::UseCases;

impl UseCases {
    /// Publishes `conversationOpened` into the outbox on the caller's transaction (ENG-589).
    pub async fn publish_conversation_opened(
        &self,
        tx: &mut Tx<'_>,
        event: &ConversationOpened,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, CONVERSATION_OPENED, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_conversation_opened writes one outbox row that rolls back with the transaction"]
    fn publish_conversation_opened_outbox() {}
}
