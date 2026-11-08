//! `adminModerationActions` (Go `biz/actions.go`, MOD-16): a member's actions, newest first.

use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::{ACTIONS_SHOWN, Action};

impl UseCases {
    /// The member's last [`ACTIONS_SHOWN`] actions.
    pub async fn admin_moderation_actions(&self, user_id: &str) -> Result<Vec<Action>, AppError> {
        Ok(self
            .repo
            .actions_of(self.db.conn(), user_id, ACTIONS_SHOWN)
            .await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: newest first, at most 100"]
    fn admin_moderation_actions_rules() {}
}
