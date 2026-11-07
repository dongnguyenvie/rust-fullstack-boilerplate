use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_users_port::{DELETED, Deleted};

use super::UseCases;

impl UseCases {
    /// Publishes `deleted` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_deleted(&self, tx: &mut Tx<'_>, event: &Deleted) -> Result<(), AppError> {
        self.events
            .publish_json(tx, DELETED, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_deleted writes one outbox row that rolls back with the transaction"]
    fn publish_deleted_outbox() {}
}
