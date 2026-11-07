//! The use cases of the users module, one per file. [`UseCases`] holds what they share and each use
//! case is one method in its own file; the traits they need are declared in [`ports`], so a use
//! case never sees sqlx.

mod auth_members;
mod chats_reads;
mod complete_onboarding;
mod consent;
mod me;
mod member;
mod members;
mod notifications_reads;
pub mod ports;
mod publish_onboarded;
mod safety_reads;
mod subscriptions_reads;
mod support_reads;
mod update_locale;
mod update_onboarding;

use std::sync::Arc;

use rb_infra_events::Publisher;
use rb_infra_observability::Analytics;
use rb_infra_queue::Queue;
use rb_kernel_core::Clock;
use rb_kernel_db::Db;
use rb_kernel_http::{GuardState, Guards};

pub use auth_members::AuthMembersProvider;
pub use chats_reads::ChatsReadsProvider;
pub use me::Me;
pub use members::MemberRow;
pub use notifications_reads::NotificationsReadsProvider;
pub use ports::{
    Blocks, ConsentCheck, Consumers, DirectoryCursor, DirectoryQuery, Photos, Repository,
};
pub use safety_reads::SafetyReadsProvider;
pub use subscriptions_reads::SubscriptionsReadsProvider;
pub use support_reads::SupportReadsProvider;

/// The use cases of the module on their shared components.
// `jobs` is read by the lifecycle and export use cases of RB-3.7 and RB-3.8.
#[allow(dead_code)]
pub struct UseCases {
    repo: Arc<dyn Repository>,
    db: Db,
    clock: Arc<dyn Clock>,
    jobs: Arc<dyn Queue>,
    events: Arc<dyn Publisher>,
    analytics: Arc<dyn Analytics>,
    guards: Arc<Guards>,
    consumers: Consumers,
}

/// What [`UseCases::new`] binds the use cases to.
pub struct Components {
    pub repo: Arc<dyn Repository>,
    pub db: Db,
    pub clock: Arc<dyn Clock>,
    pub jobs: Arc<dyn Queue>,
    pub events: Arc<dyn Publisher>,
    pub analytics: Arc<dyn Analytics>,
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
            events: c.events,
            analytics: c.analytics,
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
