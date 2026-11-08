//! `acknowledgeModerationNotice` (Go `biz/notices.go`, MOD-20): idempotent; a notice that is not
//! the caller's or not a warning changes nothing.

use rb_kernel_core::{AppError, ids};

use super::UseCases;

impl UseCases {
    /// Marks the notice acknowledged.
    pub async fn acknowledge_moderation_notice(
        &self,
        user_id: &str,
        id: &str,
    ) -> Result<(), AppError> {
        if !ids::valid(id) {
            return Ok(());
        }
        self.repo
            .acknowledge(self.db.conn(), user_id, id, self.clock.now())
            .await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: acknowledges once, ignores another member's or a non-WARN action"]
    fn acknowledge_moderation_notice_rules() {}
}
