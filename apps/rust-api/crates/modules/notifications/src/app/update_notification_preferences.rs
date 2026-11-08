//! `updateNotificationPreferences` (Go `biz/update_preferences.go`, NTF-13): changes the toggles
//! that are set and returns them all.

use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::Preferences;

impl UseCases {
    pub async fn update_notification_preferences(
        &self,
        user_id: &str,
        new_message: Option<bool>,
    ) -> Result<Preferences, AppError> {
        self.repo
            .save_preferences(self.db.conn(), user_id, new_message, self.clock.now())
            .await?;
        self.notification_preferences(user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): repo: update_notification_preferences inserts then updates, an empty body keeps the toggles and stamps updated_at"]
    fn update_preferences_repo() {}
}
