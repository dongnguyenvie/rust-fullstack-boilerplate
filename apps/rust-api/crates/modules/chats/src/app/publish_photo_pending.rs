use rb_infra_events::PublisherExt;
use rb_kernel_core::AppError;
use rb_kernel_db::Tx;
use rb_mod_chats_port::{PHOTO_PENDING, PhotoPending};

use super::UseCases;

impl UseCases {
    /// Publishes `photoPending` into the outbox on the caller's transaction: it commits or rolls back with
    /// the change that caused it (ENG-589).
    pub async fn publish_photo_pending(
        &self,
        tx: &mut Tx<'_>,
        event: &PhotoPending,
    ) -> Result<(), AppError> {
        self.events
            .publish_json(tx, PHOTO_PENDING, event)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: publish_photo_pending writes one outbox row that rolls back with the transaction"]
    fn publish_photo_pending_outbox() {}
}
