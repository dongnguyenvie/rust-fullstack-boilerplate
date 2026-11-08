//! What other modules read of subscriptions (ENG-583), adapted in `rb_app::adapters`: the plan of
//! a member, paid members among ids (Go `UsersReads`), the data export (ACC-141), the admin member
//! section and the dashboard metrics (ADM-40).

use std::collections::BTreeMap;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use rb_kernel_core::enums::{AdminMetric, Entitlement, SubscriptionTier};
use rb_kernel_core::{AppError, Clock};
use rb_kernel_db::Db;
use rb_mod_subscriptions_port::{AdminSubscription, SubscriptionsExport};

use super::{Entitlements, Repository};

/// One dashboard aggregate: empty `dimensions` is the metric's total.
#[derive(Debug, Clone, PartialEq)]
pub struct MetricRow {
    pub metric: AdminMetric,
    pub dimensions: BTreeMap<String, String>,
    pub value: f64,
}

/// The read side of the module, built by `rb_mod_subscriptions::provider`.
pub struct SubscriptionsProvider {
    db: Db,
    clock: Arc<dyn Clock>,
    repo: Arc<dyn Repository>,
    ent: Arc<Entitlements>,
}

impl SubscriptionsProvider {
    pub(crate) fn new(
        db: Db,
        clock: Arc<dyn Clock>,
        repo: Arc<dyn Repository>,
        ent: Arc<Entitlements>,
    ) -> Self {
        Self {
            db,
            clock,
            repo,
            ent,
        }
    }

    /// The member's plan (SUB-18), cached.
    pub async fn plan_of(&self, user_id: &str) -> Result<SubscriptionTier, AppError> {
        self.ent.plan_of(self.db.conn(), user_id).await
    }

    /// Whether the member's plan has feature `f`.
    pub async fn has(&self, user_id: &str, f: Entitlement) -> Result<bool, AppError> {
        self.ent.has(self.db.conn(), user_id, f).await
    }

    /// The members among `ids` on a paid plan, of `tier` when given (Go `PaidAmong`).
    pub async fn paid_among(
        &self,
        ids: &[String],
        tier: Option<SubscriptionTier>,
    ) -> Result<Vec<String>, AppError> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        Ok(self
            .repo
            .paid_among(
                self.db.conn(),
                ids,
                tier.map(SubscriptionTier::as_str),
                self.clock.now(),
            )
            .await?)
    }

    /// The `subscriptions` file of the data export.
    pub async fn export(&self, user_id: &str) -> Result<SubscriptionsExport, AppError> {
        Ok(self.repo.export(self.db.conn(), user_id).await?)
    }

    /// The `subscription` section of the admin member page.
    pub async fn admin_section(&self, user_id: &str) -> Result<AdminSubscription, AppError> {
        let e = self
            .repo
            .current_entitlement(self.db.conn(), user_id, None, self.clock.now())
            .await?;
        Ok(match e {
            None => AdminSubscription {
                tier: SubscriptionTier::Free.as_str().to_string(),
                expires_at: None,
                status: None,
            },
            Some(e) => AdminSubscription {
                tier: e.plan,
                expires_at: Some(e.expires_at),
                status: Some(e.status),
            },
        })
    }

    /// The metrics the module owns.
    pub fn metrics(&self) -> Vec<AdminMetric> {
        vec![AdminMetric::ActiveSubscriptions, AdminMetric::Revenue]
    }

    /// ACTIVE_SUBSCRIPTIONS at the day's end (total first, then per plan) and REVENUE of the
    /// production purchases of the day per store and currency (Go `Metrics.Compute`).
    pub async fn compute_metrics(
        &self,
        date: &str,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<Vec<MetricRow>, AppError> {
        let plans = self.repo.active_subscriptions(self.db.conn(), end).await?;
        let total: i64 = plans.iter().map(|p| p.value).sum();
        let mut out = vec![MetricRow {
            metric: AdminMetric::ActiveSubscriptions,
            dimensions: BTreeMap::new(),
            value: total as f64,
        }];
        out.extend(plans.into_iter().map(|p| MetricRow {
            metric: AdminMetric::ActiveSubscriptions,
            dimensions: BTreeMap::from([("plan".to_string(), p.plan)]),
            value: p.value as f64,
        }));
        let mut unpriced = 0;
        for r in self.repo.revenue(self.db.conn(), start, end).await? {
            let (Some(currency), Some(value)) = (r.currency, r.value) else {
                unpriced += r.count;
                continue;
            };
            out.push(MetricRow {
                metric: AdminMetric::Revenue,
                dimensions: BTreeMap::from([
                    ("store".to_string(), r.store),
                    ("currency".to_string(), currency),
                ]),
                value,
            });
        }
        if unpriced > 0 {
            tracing::warn!(
                date,
                count = unpriced,
                "subscriptions: revenue skipped transactions without a price"
            );
        }
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: provider: compute_metrics answers the ACTIVE_SUBSCRIPTIONS total then one row per plan, REVENUE per store and currency of production purchases, skipping unpriced ones"]
    fn compute_metrics() {}

    #[test]
    #[ignore = "test ticket: provider: admin_section is FREE with nulls without a current entitlement, else its plan, expiry and status; export lists purchases and entitlements oldest first"]
    fn admin_section_export() {}

    #[test]
    #[ignore = "test ticket: provider: paid_among keeps the members with a current entitlement, of the tier when given"]
    fn paid_among() {}
}
