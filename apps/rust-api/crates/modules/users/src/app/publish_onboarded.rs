use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_users_port::{ONBOARDED, Onboarded};

use super::UseCases;

impl UseCases {
    /// Publishes `onboarded` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_onboarded(
        &self,
        tx: &mut Tx<'_>,
        event: &Onboarded,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, ONBOARDED, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_onboarded writes one outbox row that rolls back with the transaction"]
    fn publish_onboarded_outbox() {}
}
