//! The use cases of the notifications module, one per file. [`UseCases`] holds what they share and
//! each use case is one method in its own file; the traits they need are declared in [`ports`], so
//! a use case never sees sqlx.

mod check_receipts;
mod deliver_push;
mod listeners;
mod notification_preferences;
pub mod ports;
mod provider;
mod purge_stale_tokens;
mod push_gate;
mod register_push_token;
mod unregister_push_token;
mod update_notification_preferences;

use std::sync::Arc;

use rb_infra_cache::Cache;
use rb_infra_push::Sender;
use rb_infra_queue::{JobError, Queue};
use rb_kernel_core::{AppError, Clock};
use rb_kernel_db::Db;
use rb_kernel_http::{GuardState, Guards};

pub use ports::{Accounts, Blocks, Chats, Consumers, PushAccount, Repository, TokenWrite};
pub use provider::NotificationsProvider;
pub use register_push_token::RegisterPushTokenInput;

/// The use cases of the module on their shared components.
pub struct UseCases {
    repo: Arc<dyn Repository>,
    db: Db,
    clock: Arc<dyn Clock>,
    jobs: Arc<dyn Queue>,
    cache: Arc<dyn Cache>,
    push: Arc<dyn Sender>,
    guards: Arc<Guards>,
    consumers: Consumers,
}

/// What [`UseCases::new`] binds the use cases to.
pub struct Components {
    pub repo: Arc<dyn Repository>,
    pub db: Db,
    pub clock: Arc<dyn Clock>,
    pub jobs: Arc<dyn Queue>,
    pub cache: Arc<dyn Cache>,
    pub push: Arc<dyn Sender>,
    pub guards: Arc<Guards>,
    pub consumers: Consumers,
}

impl UseCases {
    /// Binds the use cases to their components.
    pub fn new(c: Components) -> Self {
        Self {
            repo: c.repo,
            db: c.db,
            clock: c.clock,
            jobs: c.jobs,
            cache: c.cache,
            push: c.push,
            guards: c.guards,
            consumers: c.consumers,
        }
    }
}

/// Gives the `MemberAuth` extractor the guards of `Deps`.
impl GuardState for UseCases {
    fn guards(&self) -> &Guards {
        &self.guards
    }
}

/// A failure the queue retries.
fn retry(e: impl Into<AppError>) -> JobError {
    JobError::retry(e.into().to_string())
}
