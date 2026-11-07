//! The provider the subscriptions module reads members through (Go `port.SubscriptionsReads`,
//! SUB-32..35, ADM-40). It answers in the DTOs of `rb_mod_users_port`; RB-7.8 adapts it to the trait
//! subscriptions declares.

use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_mod_users_port::subscriptions::SubscriptionAccount;

use super::UseCases;

/// Gives the subscriptions module the account behind a store notification.
pub struct SubscriptionsReadsProvider {
    cases: Arc<UseCases>,
}

impl SubscriptionsReadsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// The member's account, or `None` when there is no such member.
    pub async fn account(&self, user_id: &str) -> Result<Option<SubscriptionAccount>, AppError> {
        let rows = self
            .cases
            .repo
            .find_users(self.cases.db.conn(), &[user_id.to_string()])
            .await?;
        Ok(rows.into_iter().next().map(|u| SubscriptionAccount {
            status: u.status,
            deleted: u.deleted_at.is_some(),
            created_at: u.created_at,
            onboarding_completed_at: u.onboarding_completed_at,
        }))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: account is None for an unknown or malformed id and flags a deleted member"]
    fn subscription_account_repo() {}
}
