//! The use cases of the notifications module, one per file. [`UseCases`] holds what they share and
//! each use case is one method in its own file; the traits they need are declared in [`ports`], so
//! a use case never sees sqlx.

mod check_receipts;
mod deliver_push;
mod get_consent;
mod listeners;
mod notification_preferences;
mod on_message_sent;
pub mod ports;
mod provider;
mod provider_event;
mod purge_stale_tokens;
mod push_gate;
mod register_push_token;
mod set_consent;
mod sns_events;
mod unregister_push_token;
mod unsubscribe;
mod update_notification_preferences;
mod verify_sns;

use std::sync::Arc;

use rb_infra_cache::Cache;
use rb_infra_push::Sender;
use rb_infra_queue::{JobError, Queue};
use rb_infra_ratelimit::Limiter;
use rb_kernel_core::{AppError, Clock};
use rb_kernel_db::Db;
use rb_kernel_http::{GuardState, Guards};

pub use get_consent::{Consent, ConsentEvent, ConsentRepository, ConsentState, Suppression};
pub use ports::{
    Accounts, Blocks, Chats, Consumers, MailMembers, PushAccount, Repository, TokenWrite,
};
pub use provider::NotificationsProvider;
pub use provider_event::{ProviderEvent, email_hash};
pub use register_push_token::RegisterPushTokenInput;
pub use set_consent::Meta;
pub use sns_events::{SnsEnvelope, sns_events};
pub use unsubscribe::{
    TOKEN_MAX, invalid_unsubscribe_token, sign_unsubscribe_token, verify_unsubscribe_token,
};
pub use verify_sns::VerifySns;

/// The use cases of the module on their shared components.
pub struct UseCases {
    repo: Arc<dyn Repository>,
    consents: Arc<dyn ConsentRepository>,
    limiter: Arc<dyn Limiter>,
    marketing: Marketing,
    sns: VerifySns,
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
    pub consents: Arc<dyn ConsentRepository>,
    pub limiter: Arc<dyn Limiter>,
    pub marketing: Marketing,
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
            sns: VerifySns::new(&c.marketing.sns_topics),
            repo: c.repo,
            consents: c.consents,
            limiter: c.limiter,
            marketing: c.marketing,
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

/// The marketing secrets and the SES topics (`MARKETING_UNSUBSCRIBE_SECRET`,
/// `EMAIL_WEBHOOK_SECRET`, `SES_SNS_TOPIC_ARNS`).
#[derive(Debug, Clone, Default)]
pub struct Marketing {
    pub unsubscribe_secret: String,
    pub webhook_secret: String,
    pub sns_topics: Vec<String>,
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
