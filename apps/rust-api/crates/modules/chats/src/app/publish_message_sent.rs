use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_chats_port::{MESSAGE_SENT, MessageSent};

use super::UseCases;

impl UseCases {
    /// Publishes `messageSent` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_message_sent(
        &self,
        tx: &mut Tx<'_>,
        event: &MessageSent,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, MESSAGE_SENT, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_message_sent writes one outbox row that rolls back with the transaction"]
    fn publish_message_sent_outbox() {}
}
