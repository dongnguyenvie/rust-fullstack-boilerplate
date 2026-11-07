use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_auth_port::{SIGNED_OUT, SignedOut};

use super::UseCases;

impl UseCases {
    /// Publishes `signedOut` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_signed_out(
        &self,
        tx: &mut Tx<'_>,
        event: &SignedOut,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, SIGNED_OUT, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_signed_out writes one outbox row that rolls back with the transaction"]
    fn publish_signed_out_outbox() {}
}
