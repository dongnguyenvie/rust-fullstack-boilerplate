use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_safety_port::{FLAGGED, Flagged};

use super::UseCases;

impl UseCases {
    /// Publishes `flagged` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_flagged(&self, tx: &mut Tx<'_>, event: &Flagged) -> Result<(), AppError> {
        self.events
            .publish_json(tx, FLAGGED, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_flagged writes one outbox row that rolls back with the transaction"]
    fn publish_flagged_outbox() {}
}
