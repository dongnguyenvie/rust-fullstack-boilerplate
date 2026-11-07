//! `rb_mod_users` consumes the current-consent check from the auth module (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_users::ConsentCheck;

/// Every member holds the consent until the auth module is ported.
pub struct UsersAuth;

#[async_trait]
impl ConsentCheck for UsersAuth {
    // TODO(RB-3.3): ask the auth module whether the member accepted the current Terms and Privacy.
    async fn has_current_consent(&self, _user_id: &str) -> Result<bool, AppError> {
        Ok(true)
    }
}
