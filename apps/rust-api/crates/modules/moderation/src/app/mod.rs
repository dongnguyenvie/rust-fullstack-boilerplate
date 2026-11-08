//! The use cases of the moderation module, one per file. [`UseCases`] holds what they share and each use
//! case is one method in its own file; the traits they need are declared here, so a use case never
//! sees sqlx.

mod acknowledge_moderation_notice;
mod act;
mod admin_add_ban_entry;
mod admin_ban_entries;
mod admin_moderate_user;
mod admin_moderation_actions;
mod admin_remove_ban_entry;
mod audit;
mod end_suspension_job;
mod my_moderation_notices;
mod provider;
mod publish_action_taken;
mod sweep_suspension_job;

use std::collections::HashMap;
use std::sync::Arc;

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_infra_audit::AuditWriter;
use rb_infra_events::Publisher;
use rb_infra_queue::Queue;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::{AppError, Clock, codes};
use rb_kernel_db::{Conn, Db, DbError, Tx};
use rb_kernel_http::{AdminPrincipal, GuardState, Guards};

pub use act::{ActInput, Meta};
pub use admin_add_ban_entry::AddBanEntryInput;
pub use admin_ban_entries::{BanEntriesPage, BanEntryView};
pub use admin_moderate_user::ModerateUserInput;
pub use provider::{BanHit, BanQuery, ModerationProvider};

use crate::domain::{Action, BanEntry, IdentityValue, MemberState, Transition};

/// Reads and writes of the tables the module owns (Go `biz.Store`).
#[async_trait]
pub trait Repository: Send + Sync {
    async fn create_action(&self, conn: Conn<'_>, a: &Action) -> Result<(), DbError>;
    async fn actions_of(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        limit: i64,
    ) -> Result<Vec<Action>, DbError>;
    /// The unacknowledged WARN actions of the member, oldest first.
    async fn notices(&self, conn: Conn<'_>, user_id: &str) -> Result<Vec<Action>, DbError>;
    async fn acknowledge(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        action_id: &str,
        at: DateTime<Utc>,
    ) -> Result<(), DbError>;
    async fn latest_suspend_id(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<Option<String>, DbError>;
    async fn banned_between(
        &self,
        conn: Conn<'_>,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<Vec<String>, DbError>;
    /// Returns how many rows were inserted; a value already listed keeps its row (MOD-22).
    async fn insert_ban_entries(&self, conn: Conn<'_>, rows: &[BanEntry]) -> Result<u64, DbError>;
    /// Deletes the entries the member's bans wrote, except reason `underage` (MOD-18, MOD-22).
    async fn delete_ban_entries_of_bans(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<u64, DbError>;
    /// The oldest entry matching any hash.
    async fn find_ban_entry(
        &self,
        conn: Conn<'_>,
        hashes: &[String],
    ) -> Result<Option<BanEntry>, DbError>;
    /// Newest first, strictly after the keyset `(created_at, id)`.
    async fn ban_entries(
        &self,
        conn: Conn<'_>,
        after: Option<(DateTime<Utc>, String)>,
        limit: i64,
    ) -> Result<Vec<BanEntry>, DbError>;
    async fn ban_entry_by_hash(
        &self,
        conn: Conn<'_>,
        hash: &str,
    ) -> Result<Option<BanEntry>, DbError>;
    async fn ban_entry_by_id(&self, conn: Conn<'_>, id: &str) -> Result<Option<BanEntry>, DbError>;
    async fn delete_ban_entry(&self, conn: Conn<'_>, id: &str) -> Result<(), DbError>;
}

/// The account state and sessions of members (users and auth, Go `biz.Accounts`).
#[async_trait]
pub trait Accounts: Send + Sync {
    /// `None` when the member does not exist (or is purged).
    async fn state(&self, conn: Conn<'_>, user_id: &str) -> Result<Option<MemberState>, AppError>;
    /// Sets the status and `suspended_until`; a member pending deletion keeps the status kept for
    /// restore (ACC-62).
    async fn set_status(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        to: &Transition,
    ) -> Result<(), AppError>;
    async fn identity_values(&self, user_id: &str) -> Result<Vec<IdentityValue>, AppError>;
    /// Ids of the members whose suspension ended before `now`.
    async fn expired_suspensions(
        &self,
        now: DateTime<Utc>,
        limit: i64,
    ) -> Result<Vec<String>, AppError>;
    async fn revoke_sessions(&self, user_id: &str) -> Result<(), AppError>;
}

/// The staff accounts (admin): moderators carry no name, the console shows their email.
#[async_trait]
pub trait Staff: Send + Sync {
    async fn emails(&self, ids: &[String]) -> Result<HashMap<String, String>, AppError>;
}

/// The member flags (safety).
#[async_trait]
pub trait Flags: Send + Sync {
    /// Closes the open flag of the type; false when none was open.
    async fn resolve_flag(
        &self,
        user_id: &str,
        typ: &str,
        resolution: &str,
    ) -> Result<bool, AppError>;
}

/// The modules whose data the use cases read, as adapters.
#[derive(Clone)]
pub struct Consumers {
    pub accounts: Arc<dyn Accounts>,
    pub staff: Arc<dyn Staff>,
    pub flags: Arc<dyn Flags>,
}

/// What [`UseCases::new`] binds the use cases to.
pub struct Components {
    pub repo: Arc<dyn Repository>,
    pub db: Db,
    pub clock: Arc<dyn Clock>,
    pub jobs: Arc<dyn Queue>,
    pub events: Arc<dyn Publisher>,
    pub audit: Arc<dyn AuditWriter>,
    pub guards: Arc<Guards>,
    /// `BAN_LIST_SECRET`, the HMAC key of the ban list.
    pub ban_secret: Vec<u8>,
    pub consumers: Consumers,
}

/// The use cases of the module on their shared components.
pub struct UseCases {
    repo: Arc<dyn Repository>,
    db: Db,
    clock: Arc<dyn Clock>,
    jobs: Arc<dyn Queue>,
    events: Arc<dyn Publisher>,
    audit: Arc<dyn AuditWriter>,
    guards: Arc<Guards>,
    ban_secret: Vec<u8>,
    consumers: Consumers,
}

impl UseCases {
    /// Binds the use cases to their components.
    pub fn new(c: Components) -> Self {
        Self {
            repo: c.repo,
            db: c.db,
            clock: c.clock,
            jobs: c.jobs,
            events: c.events,
            audit: c.audit,
            guards: c.guards,
            ban_secret: c.ban_secret,
            consumers: c.consumers,
        }
    }

    /// Refuses with 403 `PERMISSION_REQUIRED` unless the staff role grants `permission`.
    pub fn require(
        &self,
        admin: &AdminPrincipal,
        permission: PermissionKey,
    ) -> Result<(), AppError> {
        if rb_mod_admin_port::grants(&admin.role, permission) {
            Ok(())
        } else {
            Err(AppError::forbidden(codes::PERMISSION_REQUIRED, ""))
        }
    }
}

/// Gives the `MemberAuth` and `AdminAuth` extractors the guards of `Deps`.
impl GuardState for UseCases {
    fn guards(&self) -> &Guards {
        &self.guards
    }
}
