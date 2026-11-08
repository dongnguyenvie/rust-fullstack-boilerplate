use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_safety_port::{AUTO_HIDDEN, AutoHidden};

use super::UseCases;

impl UseCases {
    /// Publishes `autoHidden` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_auto_hidden(
        &self,
        tx: &mut Tx<'_>,
        event: &AutoHidden,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, AUTO_HIDDEN, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_auto_hidden writes one outbox row that rolls back with the transaction"]
    fn publish_auto_hidden_outbox() {}
}
