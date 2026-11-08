//! A member's plan (SUB-17, SUB-18, Go `biz/entitlements.go`): computed from the current
//! entitlements, cached five minutes, invalidated after every change; a change of FREE to paid
//! or back publishes `subscriptions.started` / `subscriptions.ended`.

use std::sync::Arc;

use chrono::{DateTime, Utc};
use rb_infra_cache::Cache;
use rb_infra_events::{Publisher, PublisherExt};
use rb_infra_observability::Analytics;
use rb_kernel_core::enums::{Entitlement, SubscriptionTier};
use rb_kernel_core::{AppError, Clock};
use rb_kernel_db::{Conn, Tx};
use rb_mod_subscriptions_port::{ENDED, STARTED, SubscriptionEvent};
use serde::{Deserialize, Serialize};

use super::Repository;
use crate::domain::catalog;
use crate::domain::constants::{ENTITLEMENT_CACHE_PREFIX, ENTITLEMENT_CACHE_TTL};

/// The cached plan: valid while `until` (the first end of a current entitlement) is ahead.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct CachedPlan {
    plan: String,
    until: Option<DateTime<Utc>>,
}

/// The plan service, shared by the use cases and the provider.
pub struct Entitlements {
    pub(crate) repo: Arc<dyn Repository>,
    pub(crate) clock: Arc<dyn Clock>,
    pub(crate) cache: Arc<dyn Cache>,
    pub(crate) events: Arc<dyn Publisher>,
    pub(crate) analytics: Arc<dyn Analytics>,
}

fn key(user_id: &str) -> String {
    format!("{ENTITLEMENT_CACHE_PREFIX}{user_id}")
}

impl Entitlements {
    /// Binds the service.
    pub fn new(
        repo: Arc<dyn Repository>,
        clock: Arc<dyn Clock>,
        cache: Arc<dyn Cache>,
        events: Arc<dyn Publisher>,
        analytics: Arc<dyn Analytics>,
    ) -> Self {
        Self {
            repo,
            clock,
            cache,
            events,
            analytics,
        }
    }

    /// The member's plan, from the cache when it is still valid (Go `PlanOf`).
    pub async fn plan_of(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<SubscriptionTier, AppError> {
        let now = self.clock.now();
        if let Ok(Some(raw)) = self.cache.get(&key(user_id)).await
            && let Ok(c) = serde_json::from_slice::<CachedPlan>(&raw)
            && c.until.is_none_or(|u| u > now)
        {
            return Ok(catalog::tier(&c.plan));
        }
        let c = self.compute(conn, user_id, now).await?;
        match serde_json::to_vec(&c) {
            Ok(raw) => {
                if let Err(e) = self
                    .cache
                    .set(&key(user_id), &raw, ENTITLEMENT_CACHE_TTL)
                    .await
                {
                    tracing::warn!(err = %e, "subscriptions: plan not cached");
                }
            }
            Err(e) => tracing::warn!(err = %e, "subscriptions: plan not cached"),
        }
        Ok(catalog::tier(&c.plan))
    }

    /// The member's plan, never from the cache (Go `PlanFromDatabase`).
    pub async fn plan_from_database(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<SubscriptionTier, AppError> {
        let c = self.compute(conn, user_id, self.clock.now()).await?;
        Ok(catalog::tier(&c.plan))
    }

    /// Whether the member's plan has feature `f` (Go `Has`).
    pub async fn has(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        f: Entitlement,
    ) -> Result<bool, AppError> {
        let plan = self.plan_of(conn, user_id).await?;
        Ok(catalog::features(plan).contains(&f))
    }

    /// Drops the cached plan (Go `Invalidate`).
    pub async fn invalidate(&self, user_id: &str) {
        invalidate(self.cache.as_ref(), user_id).await;
    }

    async fn compute(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        now: DateTime<Utc>,
    ) -> Result<CachedPlan, AppError> {
        let rows = self.repo.current_plans(conn, user_id, now).await?;
        let mut best = CachedPlan {
            plan: SubscriptionTier::Free.as_str().to_string(),
            until: None,
        };
        for r in rows {
            if catalog::rank(&r.plan) > catalog::rank(&best.plan) {
                best.plan = r.plan;
            }
            if best.until.is_none_or(|u| r.expires_at < u) {
                best.until = Some(r.expires_at);
            }
        }
        Ok(best)
    }

    /// Run in the transaction of a change (Go `afterChange`): drops the cache after commit and,
    /// when the member went FREE to paid or back, publishes the event and captures the analytics
    /// event after commit.
    pub(crate) async fn after_change(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        before: SubscriptionTier,
        product_id: Option<String>,
        store: Option<String>,
    ) -> Result<(), AppError> {
        let cache = self.cache.clone();
        let uid = user_id.to_string();
        tx.after_commit(async move { invalidate(cache.as_ref(), &uid).await });
        let after = self.plan_from_database(tx.conn(), user_id).await?;
        let free = SubscriptionTier::Free;
        let (plan, event, topic) = if before == free && after != free {
            (after, "subscription_started", STARTED)
        } else if before != free && after == free {
            (before, "subscription_ended", ENDED)
        } else {
            return Ok(());
        };
        let mut props = serde_json::Map::new();
        props.insert("plan".into(), plan.as_str().into());
        props.insert("store".into(), or_unknown(store.as_deref()).into());
        props.insert(
            "product_id".into(),
            or_unknown(product_id.as_deref()).into(),
        );
        let analytics = self.analytics.clone();
        let uid = user_id.to_string();
        tx.after_commit(async move { analytics.capture(&uid, event, props) });
        let ev = SubscriptionEvent {
            user_id: user_id.to_string(),
            plan: plan.as_str().to_string(),
            product_id,
            store,
        };
        self.events
            .publish_json(tx, topic, &ev)
            .await
            .map_err(AppError::internal)
    }
}

async fn invalidate(cache: &dyn Cache, user_id: &str) {
    if let Err(e) = cache.delete(&[&key(user_id)]).await {
        tracing::warn!(user = user_id, err = %e, "subscriptions: plan cache not dropped");
    }
}

fn or_unknown(s: Option<&str>) -> &str {
    s.unwrap_or("unknown")
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: plan_of computes the best current plan, caches it until the first end and recomputes after it; a cache failure still answers"]
    fn plan_of_cache() {}

    #[test]
    #[ignore = "test ticket: after_change publishes subscriptions.started (plan gained) on FREE to PREMIUM, subscriptions.ended (plan lost) on PREMIUM to FREE, nothing otherwise; analytics and the cache drop run after commit"]
    fn after_change_events() {}
}
