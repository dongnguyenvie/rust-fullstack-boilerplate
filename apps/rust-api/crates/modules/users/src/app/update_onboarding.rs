use rb_kernel_core::AppError;

use super::{Me, UseCases};
use crate::domain::clean_first_name;

impl UseCases {
    /// Saves the first name (ACC-181; also how it is edited later) and returns the account; a
    /// missing name leaves it as it is.
    pub async fn update_onboarding(
        &self,
        user_id: &str,
        first_name: Option<&str>,
    ) -> Result<Me, AppError> {
        self.own_row(user_id).await?;
        if let Some(raw) = first_name {
            let name = clean_first_name(raw)?;
            let now = self.clock.now();
            self.repo
                .set_first_name(self.db.conn(), user_id, &name, now)
                .await?;
        }
        self.me(user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: update_onboarding validates the first name and answers the saved account"]
    fn update_onboarding_rules() {}
}
