//! `rb_mod_subscriptions` (SUB-1..42, Go `module/subscriptions`): store purchases (App Store,
//! Google Play) verified through `rb_infra_storeverify`, the store notifications, the entitlements
//! they grant, the expiry sweep and the reconciliation. Real money goes through the stores (P7):
//! no payment-processor code.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), the webhooks, the router.
//!
//! `SubscriptionsModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_infra_events::{Delivery, listen};
use rb_infra_queue::HandlerOptions;
use rb_infra_storeverify::Stores;
use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};
use rb_mod_users_port::{PURGED, Purged};

pub use crate::app::{Consumers, MetricRow, SubscriptionsProvider};
use crate::app::{Entitlements, UseCases};
use crate::domain::constants::LANE;
use crate::domain::jobs::{
    CRON_EXPIRY_SWEEP, CRON_RECONCILE, EXPIRY_SWEEP, RECONCILE, SCHEDULE_EXPIRY_SWEEP,
    SCHEDULE_RECONCILE,
};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "subscriptions";

fn entitlements(deps: &Deps) -> Arc<Entitlements> {
    Arc::new(Entitlements::new(
        Arc::new(infra::PgStore),
        deps.clock.clone(),
        deps.cache.clone(),
        deps.events.clone(),
        deps.analytics.clone(),
    ))
}

/// The read side other modules consume (ENG-583): plan, paid members, export, admin section and
/// metrics.
pub fn provider(deps: &Deps) -> SubscriptionsProvider {
    SubscriptionsProvider::new(
        deps.db.clone(),
        deps.clock.clone(),
        Arc::new(infra::PgStore),
        entitlements(deps),
    )
}

/// The subscriptions module, built once at boot by `rb_app::modules::subscriptions`.
pub struct SubscriptionsModule {
    cases: Arc<UseCases>,
}

impl SubscriptionsModule {
    /// Wires the use cases on the shared components, the store drivers and the providers it
    /// consumes.
    pub fn new(deps: &Deps, stores: Stores, consumers: Consumers) -> Self {
        Self {
            cases: Arc::new(UseCases::new(
                deps.db.clone(),
                deps.clock.clone(),
                Arc::new(infra::PgStore),
                stores,
                entitlements(deps),
                consumers,
                deps.guards.clone(),
            )),
        }
    }
}

impl Module for SubscriptionsModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone())
    }

    fn jobs(&self, jobs: &mut JobRegistry, outbox: &dyn EventRouter) -> Result<(), QueueError> {
        {
            let cases = self.cases.clone();
            jobs.register_typed(
                EXPIRY_SWEEP,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_expiry_sweep().await }
                },
            )?;
            jobs.schedule(
                SCHEDULE_EXPIRY_SWEEP,
                CRON_EXPIRY_SWEEP,
                EXPIRY_SWEEP,
                &serde_json::json!({}),
            )?;
        }
        {
            let cases = self.cases.clone();
            jobs.register_typed(
                RECONCILE,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_reconcile().await }
                },
            )?;
            jobs.schedule(
                SCHEDULE_RECONCILE,
                CRON_RECONCILE,
                RECONCILE,
                &serde_json::json!({}),
            )?;
        }
        let cases = self.cases.clone();
        listen(jobs, outbox, LANE, PURGED, move |e: Purged, _: Delivery| {
            let cases = cases.clone();
            async move { cases.on_user_purged(&e.user_id).await }
        })?;
        // gen:jobs
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: router exposes the 5 operations under tag subscriptions plus the two webhooks; jobs() registers the expiry sweep, reconcile and the users.purged listener"]
    fn router_operations() {}
}
