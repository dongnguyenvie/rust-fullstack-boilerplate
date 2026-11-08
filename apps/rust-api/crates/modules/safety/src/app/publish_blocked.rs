use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_safety_port::{BLOCKED, Blocked};

use super::UseCases;

impl UseCases {
    /// Publishes `blocked` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_blocked(&self, tx: &mut Tx<'_>, event: &Blocked) -> Result<(), AppError> {
        self.events
            .publish_json(tx, BLOCKED, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_blocked writes one outbox row that rolls back with the transaction"]
    fn publish_blocked_outbox() {}
}
