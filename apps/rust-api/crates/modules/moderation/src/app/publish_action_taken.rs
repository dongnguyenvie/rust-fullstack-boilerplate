use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_moderation_port::{ACTION_TAKEN, ActionTaken};

use super::UseCases;

impl UseCases {
    /// Publishes `actionTaken` into the outbox on the caller's transaction: it commits or rolls back
    /// with the decision (ENG-589).
    pub async fn publish_action_taken(
        &self,
        tx: &mut Tx<'_>,
        event: &ActionTaken,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, ACTION_TAKEN, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_action_taken writes one outbox row that rolls back with the transaction"]
    fn publish_action_taken_outbox() {}
}
