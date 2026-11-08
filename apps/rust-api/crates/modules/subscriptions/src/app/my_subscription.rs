//! `mySubscription` (SUB-4, SUB-16, Go `biz/subscriptions.go`): the plan, its status, renewal
//! and the store's management link.

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::{EntitlementSource, EntitlementStatus, SubscriptionTier};

use super::UseCases;
use crate::domain::constants::management_url;

/// The member's subscription as the API answers it (Go `biz.MySubscription`).
#[derive(Debug, Clone, PartialEq)]
pub struct MySubscription {
    pub plan: String,
    pub status: Option<String>,
    pub expires_at: Option<DateTime<Utc>>,
    pub will_renew: bool,
    pub store: Option<String>,
    pub management_url: Option<String>,
    pub is_trial: bool,
    pub source: Option<String>,
}

impl MySubscription {
    fn free(plan: SubscriptionTier) -> Self {
        Self {
            plan: plan.as_str().to_string(),
            status: None,
            expires_at: None,
            will_renew: false,
            store: None,
            management_url: None,
            is_trial: false,
            source: None,
        }
    }
}

impl UseCases {
    /// `mySubscription`.
    pub async fn my_subscription(&self, user_id: &str) -> Result<MySubscription, AppError> {
        let plan = self.ent.plan_of(self.db.conn(), user_id).await?;
        let free = MySubscription::free(plan);
        if plan == SubscriptionTier::Free {
            return Ok(free);
        }
        let Some(row) = self
            .repo
            .current_entitlement(
                self.db.conn(),
                user_id,
                Some(plan.as_str()),
                self.clock.now(),
            )
            .await?
        else {
            return Ok(free);
        };
        let Some(tid) = row.transaction_id.as_deref() else {
            return Ok(MySubscription {
                status: Some(row.status),
                expires_at: Some(row.expires_at),
                source: Some(row.source),
                ..free
            });
        };
        let Some(t) = self.repo.transaction_by_id(self.db.conn(), tid).await? else {
            return Ok(free);
        };
        let will_renew = t.auto_renew && row.status == EntitlementStatus::Active.as_str();
        Ok(MySubscription {
            status: Some(row.status),
            expires_at: Some(row.expires_at),
            will_renew,
            management_url: management_url(&t.store).map(str::to_string),
            store: Some(t.store),
            is_trial: t.is_trial,
            source: Some(EntitlementSource::Store.as_str().to_string()),
            ..free
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: my_subscription: FREE with nulls; PREMIUM from a store purchase with status, expiry, willRenew only while ACTIVE and auto-renewing, store, management URL, isTrial and source STORE"]
    fn my_subscription_cases() {}
}
