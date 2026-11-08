//! `adminReleaseQueueItem` (Go `biz/release_item.go`, MOD-12): lets go of the caller's own claim.

use rb_kernel_core::AppError;

use super::UseCases;

impl UseCases {
    /// Drops the claim; someone else's claim is left alone.
    pub async fn admin_release_queue_item(
        &self,
        moderator_id: &str,
        item_type: &str,
        item_id: &str,
    ) -> Result<(), AppError> {
        Ok(self
            .repo
            .release_claim(self.db.conn(), item_type, item_id, moderator_id)
            .await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: release drops the own claim and leaves another moderator's"]
    fn admin_release_queue_item_rules() {}
}
