//! `rb_mod_users` consumes the member search filters and list marks of subscriptions and
//! moderation (ENG-583, Go `AdminUserIndex`, ADM-8, ADM-9).

use std::collections::HashSet;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::SubscriptionTier;
use rb_kernel_platform::Deps;
use rb_mod_subscriptions::SubscriptionsProvider;
use rb_mod_users::AdminIndex;

/// Paid entitlements from subscriptions; no report or flag until moderation is ported.
pub struct UsersAdminIndex {
    subscriptions: SubscriptionsProvider,
}

impl UsersAdminIndex {
    pub fn new(deps: &Deps) -> Self {
        Self {
            subscriptions: rb_mod_subscriptions::provider(deps),
        }
    }
}

#[async_trait]
impl AdminIndex for UsersAdminIndex {
    // TODO(RB-7.7): the reported member of a report id (moderation).
    async fn reported_user_of(&self, _report_id: &str) -> Result<Option<String>, AppError> {
        Ok(None)
    }

    /// The ids with an active or grace entitlement (Go `subscriptions.PaidAmong`).
    async fn paid_among(
        &self,
        ids: &[String],
        tier: Option<&str>,
    ) -> Result<HashSet<String>, AppError> {
        let tier = tier.and_then(|t| {
            SubscriptionTier::ALL
                .iter()
                .copied()
                .find(|v| v.as_str() == t)
        });
        Ok(self
            .subscriptions
            .paid_among(ids, tier)
            .await?
            .into_iter()
            .collect())
    }

    // TODO(RB-7.6): the ids with an unresolved automatic flag (moderation).
    async fn flagged_among(&self, _ids: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }

    // TODO(RB-7.7): the ids with an open report against them (moderation).
    async fn open_reported_among(&self, _ids: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
}
