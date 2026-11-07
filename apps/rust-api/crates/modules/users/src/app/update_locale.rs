use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;

use super::{Me, UseCases};

impl UseCases {
    /// Sets the UI and email language and returns the account.
    pub async fn update_locale(&self, user_id: &str, locale: Locale) -> Result<Me, AppError> {
        self.own_row(user_id).await?;
        let now = self.clock.now();
        self.repo
            .set_locale(self.db.conn(), user_id, locale.as_str(), now)
            .await?;
        self.me(user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: update_locale saves the locale and answers the account"]
    fn update_locale_rules() {}
}
