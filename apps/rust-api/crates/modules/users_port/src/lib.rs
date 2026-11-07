//! `rb_mod_users_port`: what other modules may use of the users module: DTOs, event topics and
//! payloads (ENG-583). A consumer never depends on `rb_mod_users`; it declares the trait it needs
//! in its own crate and `rb_app` adapts the provider of `rb_mod_users` to it in
//! `adapters/<consumer>_users.rs`.

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use serde::{Deserialize, Serialize};

pub mod chats;
pub mod notifications;
pub mod safety;
pub mod subscriptions;
pub mod support;

/// Topic `users.onboarded`: onboarding finished, the member is now ACTIVE (ACC-182).
pub const ONBOARDED: &str = "users.onboarded";

/// The payload of `users.onboarded` (Go `LifecycleEvent`): ids, not entities (ENG-483). Delivery is
/// at least once.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Onboarded {
    pub user_id: String,
}

/// The users row as sign-in reads and creates it (Go `port.AuthMember`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuthMember {
    pub id: String,
    pub email: String,
    pub phone: Option<String>,
    pub name: Option<String>,
    pub status: String,
    pub suspended_until: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
    pub purge_after: Option<DateTime<Utc>>,
    pub purged_at: Option<DateTime<Utc>>,
    pub onboarding_completed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Why `AuthMembersProvider::create` failed.
#[derive(Debug)]
pub enum CreateAuthMemberError {
    /// The email or phone is taken (a unique violation: two first sign-ins raced; Go
    /// `port.ErrConflict`).
    Conflict,
    /// Any other failure.
    Other(AppError),
}

impl From<CreateAuthMemberError> for AppError {
    fn from(e: CreateAuthMemberError) -> Self {
        match e {
            CreateAuthMemberError::Conflict => AppError::internal("users: unique violation"),
            CreateAuthMemberError::Other(e) => e,
        }
    }
}
