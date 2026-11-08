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
use rb_mod_moderation::ModerationProvider;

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

// TODO(RB-3.9): DAU / WAU / MAU, sign-ups and onboarding completions from the users module
// (`module/users/biz/member_metrics.go`): the users module has no member-metrics provider yet.
// TODO(RB-7.5): first messages and messages from chats.
// TODO(RB-7.8): active subscriptions and revenue from subscriptions.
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
        Arc::new(NoopSource(&[
            AdminMetric::FirstMessages,
            AdminMetric::Messages,
        ])),
        Arc::new(ReportsSource {
            safety: rb_mod_safety::provider(deps),
            db: deps.db.clone(),
        }),
        Arc::new(BansSource(rb_mod_moderation::provider(deps))),
        Arc::new(NoopSource(&[
            AdminMetric::ActiveSubscriptions,
            AdminMetric::Revenue,
        ])),
    ]
}
