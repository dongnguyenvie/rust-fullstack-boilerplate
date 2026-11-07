//! `rb_mod_users` consumes the consent check and the accounts provider from the auth module
//! (ENG-583).

use std::sync::{Arc, OnceLock};

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_db::Conn;
use rb_kernel_platform::Deps;
use rb_mod_auth::{AccountsProvider, AuthModule, ConsentProvider};
use rb_mod_users::{Accounts, AppleGrant, AuthPayload, ClientMeta, ConsentCheck, DeviceInput};

use super::{AuthAppConfig, AuthModeration, AuthUsers};

/// The auth module as the users module consumes it. The consent check is built eagerly on its own
/// (no members, no guards); the accounts provider needs a whole auth module, which needs a users
/// module, which needs this adapter: it is built on the first call so the cycle never closes at
/// boot.
pub struct UsersAuth {
    deps: Deps,
    consents: Arc<ConsentProvider>,
    accounts: OnceLock<Arc<AccountsProvider>>,
}

impl UsersAuth {
    pub fn new(deps: &Deps) -> Self {
        Self {
            deps: deps.clone(),
            consents: rb_mod_auth::consent_provider(deps, Arc::new(AuthAppConfig::new(deps))),
            accounts: OnceLock::new(),
        }
    }

    // TODO(RB-3.5): the built auth module binds its member validator into the shared guards a
    // second time (the first build wins and logs); an `accounts_provider(deps, consumers)` helper
    // in `rb_mod_auth`, like `consent_provider`, removes the extra build.
    fn accounts(&self) -> &Arc<AccountsProvider> {
        self.accounts.get_or_init(|| {
            AuthModule::new(
                &self.deps,
                rb_mod_auth::Consumers {
                    members: Arc::new(AuthUsers::new(&self.deps)),
                    legal: Arc::new(AuthAppConfig::new(&self.deps)),
                    ban_list: Arc::new(AuthModeration),
                    appeals: Arc::new(AuthModeration),
                },
            )
            .accounts()
        })
    }
}

#[async_trait]
impl ConsentCheck for UsersAuth {
    async fn has_current_consent(&self, user_id: &str) -> Result<bool, AppError> {
        self.consents.has(user_id).await
    }
}

#[async_trait]
impl Accounts for UsersAuth {
    async fn revoke_all_sessions(&self, user_id: &str) -> Result<(), AppError> {
        self.accounts().revoke_all_sessions(user_id).await
    }

    async fn redeem_restore_token(&self, token: &str) -> Result<Option<String>, AppError> {
        self.accounts().redeem_restore_token(token).await
    }

    async fn start_session(
        &self,
        user_id: &str,
        device: &DeviceInput,
        meta: &ClientMeta,
    ) -> Result<AuthPayload, AppError> {
        self.accounts().start_session(user_id, device, meta).await
    }

    // TODO(RB-3.5): the auth module has no Apple grant store yet (Apple sign-in is RB-3.5).
    async fn apple_grant_of(&self, _user_id: &str) -> Result<Option<AppleGrant>, AppError> {
        Ok(None)
    }

    // TODO(RB-3.5): calls Apple's revoke endpoint once the Apple client exists.
    async fn revoke_apple_grant(
        &self,
        _refresh_token_enc: &str,
        _client_id: &str,
    ) -> Result<(), AppError> {
        Ok(())
    }

    // TODO(RB-3.5): the auth module owns identities, sessions and consents rows; it exposes no
    // purge call yet, so the purge leaves them until it does.
    async fn purge_member(&self, _conn: Conn<'_>, _user_id: &str) -> Result<(), AppError> {
        Ok(())
    }
}
