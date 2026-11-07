//! What the users module needs from the auth module (Go `port.Accounts` and `port.UsersReads`):
//! sessions, restore token and the Apple grant (ENG-567, ENG-583). `rb_app` adapts the provider of
//! `rb_mod_auth` to it in `adapters/users_auth.rs`; RB-3.6 extends it with the identity calls.

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_db::Conn;
use rb_mod_auth_port::{AuthPayload, ClientMeta, DeviceInput};

/// The Apple grant of a member, kept encrypted so the purge can give it back (ACC-63).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppleGrant {
    pub refresh_token_enc: String,
    pub client_id: String,
}

/// The auth module as the users module consumes it.
#[async_trait]
pub trait Accounts: Send + Sync {
    /// Ends every session of the member and drops the cached checks (ACC-39).
    async fn revoke_all_sessions(&self, user_id: &str) -> Result<(), AppError>;

    /// The member id of a restore token, burning it; `None` when unknown, expired or used.
    async fn redeem_restore_token(&self, token: &str) -> Result<Option<String>, AppError>;

    /// Opens a session for the member (restore after deletion, ACC-62).
    async fn start_session(
        &self,
        user_id: &str,
        device: &DeviceInput,
        meta: &ClientMeta,
    ) -> Result<AuthPayload, AppError>;

    /// The member's Apple grant, when they signed in with Apple.
    async fn apple_grant_of(&self, user_id: &str) -> Result<Option<AppleGrant>, AppError>;

    /// Gives a grant back to Apple.
    async fn revoke_apple_grant(
        &self,
        refresh_token_enc: &str,
        client_id: &str,
    ) -> Result<(), AppError>;

    /// Deletes the member's identities, sessions and consents on `conn` (the purge, ACC-61).
    async fn purge_member(&self, conn: Conn<'_>, user_id: &str) -> Result<(), AppError>;
}
