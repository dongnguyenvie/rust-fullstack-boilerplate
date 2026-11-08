//! `rb_mod_admin` consumes the counts of the modules that own the dashboard metrics (ENG-567,
//! ENG-583, Go `port.MetricSource` implementations): users, chats, moderation and subscriptions.
//! A module not ported yet answers with the neutral value, no rows, so its tiles read 0 until its
//! provider replaces the no-op. Go has no source for photos or safety.

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::AdminMetric;
use rb_kernel_platform::Deps;
use rb_mod_admin::app::{MetricDay, MetricSource, MetricValue};
use rb_mod_chats::ChatsProvider;
use rb_mod_moderation::ModerationProvider;
use rb_mod_subscriptions::SubscriptionsProvider;

/// A source whose provider module is not on this base: it lists the metrics it will own and
/// computes none.
struct NoopSource(&'static [AdminMetric]);

#[async_trait]
impl MetricSource for NoopSource {
    fn metrics(&self) -> Vec<AdminMetric> {
        self.0.to_vec()
    }

    async fn compute(
        &self,
        _day: &MetricDay,
        _snapshots: bool,
    ) -> Result<Vec<MetricValue>, AppError> {
        Ok(Vec::new())
    }
}

/// REPORTS: the reports filed in the day, one per report (Go `safety/biz/day_counts.go`).
struct ReportsSource {
    safety: rb_mod_safety::SafetyProvider,
    db: rb_kernel_db::Db,
}

#[async_trait]
impl MetricSource for ReportsSource {
    fn metrics(&self) -> Vec<AdminMetric> {
        vec![AdminMetric::Reports]
    }

    async fn compute(
        &self,
        day: &MetricDay,
        _snapshots: bool,
    ) -> Result<Vec<MetricValue>, AppError> {
        let reporters = self
            .safety
            .moderation()
            .reporters_between(self.db.conn(), day.start, day.end)
            .await?;
        Ok(vec![MetricValue {
            metric: AdminMetric::Reports,
            dimensions: Default::default(),
            value: reporters.len() as f64,
        }])
    }
}

/// BANS: the members banned in the day, one per BAN action (Go `moderation/biz/day_counts.go`).
struct BansSource(ModerationProvider);

#[async_trait]
impl MetricSource for BansSource {
    fn metrics(&self) -> Vec<AdminMetric> {
        vec![AdminMetric::Bans]
    }

    async fn compute(
        &self,
        day: &MetricDay,
        _snapshots: bool,
    ) -> Result<Vec<MetricValue>, AppError> {
        let banned = self.0.banned_between(day.start, day.end).await?;
        Ok(vec![MetricValue {
            metric: AdminMetric::Bans,
            dimensions: Default::default(),
            value: banned.len() as f64,
        }])
    }
}

/// MESSAGES and FIRST_MESSAGES (ADM-40, Go `chats/port.Metrics`).
struct ChatsSource(Arc<ChatsProvider>);

#[async_trait]
impl MetricSource for ChatsSource {
    fn metrics(&self) -> Vec<AdminMetric> {
        vec![AdminMetric::Messages, AdminMetric::FirstMessages]
    }

    async fn compute(
        &self,
        day: &MetricDay,
        _snapshots: bool,
    ) -> Result<Vec<MetricValue>, AppError> {
        let messages = self.0.messages_between(day.start, day.end).await?;
        let first = self.0.first_messages_between(day.start, day.end).await?;
        Ok(vec![
            MetricValue {
                metric: AdminMetric::Messages,
                dimensions: Default::default(),
                value: messages as f64,
            },
            MetricValue {
                metric: AdminMetric::FirstMessages,
                dimensions: Default::default(),
                value: first as f64,
            },
        ])
    }
}

// TODO(RB-3.9): DAU / WAU / MAU, sign-ups and onboarding completions from the users module
// (`module/users/biz/member_metrics.go`): the users module has no member-metrics provider yet.
/// ACTIVE_SUBSCRIPTIONS and REVENUE (Go `subscriptions.Metrics`).
struct SubscriptionsSource(SubscriptionsProvider);

#[async_trait]
impl MetricSource for SubscriptionsSource {
    fn metrics(&self) -> Vec<AdminMetric> {
        self.0.metrics()
    }

    async fn compute(
        &self,
        day: &MetricDay,
        _snapshots: bool,
    ) -> Result<Vec<MetricValue>, AppError> {
        Ok(self
            .0
            .compute_metrics(&day.date, day.start, day.end)
            .await?
            .into_iter()
            .map(|r| MetricValue {
                metric: r.metric,
                dimensions: r.dimensions,
                value: r.value,
            })
            .collect())
    }
}

/// The sources `AdminModule::with_metric_sources` computes the dashboard from.
pub fn metric_sources(deps: &Deps) -> Vec<Arc<dyn MetricSource>> {
    vec![
        Arc::new(NoopSource(&[
            AdminMetric::Dau,
            AdminMetric::Wau,
            AdminMetric::Mau,
            AdminMetric::SignUps,
            AdminMetric::OnboardingCompletions,
        ])),
        Arc::new(ChatsSource(rb_mod_chats::provider(deps))),
        Arc::new(ReportsSource {
            safety: rb_mod_safety::provider(deps),
            db: deps.db.clone(),
        }),
        Arc::new(BansSource(rb_mod_moderation::provider(deps))),
        Arc::new(SubscriptionsSource(rb_mod_subscriptions::provider(deps))),
    ]
}
