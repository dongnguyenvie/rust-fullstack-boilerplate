//! `myModerationNotices` (Go `biz/notices.go`, MOD-20): the member's unacknowledged warnings.

use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::Action;

impl UseCases {
    /// The WARN actions the member has not acknowledged, oldest first.
    pub async fn my_moderation_notices(&self, user_id: &str) -> Result<Vec<Action>, AppError> {
        Ok(self.repo.notices(self.db.conn(), user_id).await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: only the caller's unacknowledged WARN actions, oldest first"]
    fn my_moderation_notices_rules() {}
}
