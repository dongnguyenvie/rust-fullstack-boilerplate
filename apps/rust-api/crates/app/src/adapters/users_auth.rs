//! `rb_mod_users` consumes the current-consent check from the auth module (ENG-583).

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_auth::ConsentProvider;
use rb_mod_users::ConsentCheck;

use super::AuthAppConfig;

/// The auth consent check on its own (no members, no guards), so building it never builds the
/// auth module.
pub struct UsersAuth {
    consents: Arc<ConsentProvider>,
}

impl UsersAuth {
    pub fn new(deps: &Deps) -> Self {
        Self {
            consents: rb_mod_auth::consent_provider(deps, Arc::new(AuthAppConfig::new(deps))),
        }
    }
}

#[async_trait]
impl ConsentCheck for UsersAuth {
    async fn has_current_consent(&self, user_id: &str) -> Result<bool, AppError> {
        self.consents.has(user_id).await
    }
}
