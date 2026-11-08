//! `rb_mod_admin`: the staff accounts of the admin console and their sign-in (Go `module/admin`,
//! spec `admin-console.md` ACC-80..ACC-89): email and password, mandatory TOTP with recovery codes,
//! lockout, staff sessions, and the `AdminValidator` the kernel `AdminAuth` guard calls. The role
//! table and `require_permissions` live in `rb_mod_admin_port` for every staff operation.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `AdminModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

/// The role table, for the app crate to wire (it may not depend on a `*_port` crate, ENG-581).
pub use rb_mod_admin_port::grants as role_grants;

use std::sync::Arc;

use rb_infra_queue::HandlerOptions;
use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};

use crate::app::{
    AdminTokenValidator, Components, Consumers, MetricSource, Metrics, MetricsComponents,
    ModerationReadsProvider, NotificationsReadsProvider, UseCases,
};
use crate::domain::jobs::{
    METRICS_BACKFILL, METRICS_DAILY, METRICS_DAILY_CRON, METRICS_DAILY_SCHEDULE,
    MetricsBackfillPayload,
};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "admin";

/// The use cases alone, without binding the staff validator into the guards.
fn build_cases(deps: &Deps, consumers: Consumers) -> Arc<UseCases> {
    Arc::new(UseCases::new(Components {
        repo: Arc::new(infra::PgStore),
        staff: Arc::new(infra::PgStore),
        audit_log: Arc::new(infra::PgStore),
        mail: deps.mail.clone(),
        web_url: deps.config.http.public_web_url.clone(),
        db: deps.db.clone(),
        clock: deps.clock.clone(),
        tokens: deps.tokens.clone(),
        hasher: deps.hasher.clone(),
        cipher: deps.cipher.clone(),
        audit: deps.audit.clone(),
        limiter: deps.ratelimit.clone(),
        guards: deps.guards.clone(),
        consumers,
    }))
}

/// The staff-account reads of the moderation module alone: one build of the use cases, and the
/// staff validator is not bound (only [`AdminModule::new`] binds it).
pub fn moderation_reads(deps: &Deps, consumers: Consumers) -> Arc<ModerationReadsProvider> {
    Arc::new(ModerationReadsProvider::new(build_cases(deps, consumers)))
}

/// The admin module, built once at boot by `rb_app::modules::admin`.
pub struct AdminModule {
    cases: Arc<UseCases>,
    metrics: Arc<Metrics>,
}

impl AdminModule {
    /// Wires the repository and the use cases and binds the staff validator into the shared
    /// guards. Built once per process: a second build keeps the first validator and logs.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        Self::with_sources(deps, consumers, Vec::new())
    }

    /// Like [`Self::new`] with the sources of the modules that own the dashboard counts (ENG-567;
    /// `rb_app::adapters` builds them, a no-op for a module not ported yet).
    pub fn with_sources(
        deps: &Deps,
        consumers: Consumers,
        sources: Vec<Arc<dyn MetricSource>>,
    ) -> Self {
        let cases = build_cases(deps, consumers);
        if let Err(e) = deps
            .guards
            .bind_admin(Arc::new(AdminTokenValidator::new(cases.clone())))
        {
            tracing::warn!(error = %e, "admin: staff validator not bound");
        }
        let metrics = Arc::new(Metrics::new(MetricsComponents {
            repo: Arc::new(infra::PgDailyMetrics),
            sources,
            db: deps.db.clone(),
            clock: deps.clock.clone(),
            jobs: deps.jobs.clone(),
            guards: deps.guards.clone(),
        }));
        Self { cases, metrics }
    }
}

impl AdminModule {
    /// The provider other modules record their staff actions with (`rb_mod_admin_port`).
    pub fn audit_provider(&self) -> Arc<dyn crate::app::AuditProvider> {
        self.cases.audit_provider()
    }

    /// The staff-account reads of the moderation module (RB-7.6 adapts it).
    pub fn moderation_reads(&self) -> Arc<ModerationReadsProvider> {
        Arc::new(ModerationReadsProvider::new(self.cases.clone()))
    }

    /// The staff-account reads of the notifications module (RB-5.5 adapts it).
    pub fn notifications_reads(&self) -> Arc<NotificationsReadsProvider> {
        Arc::new(NotificationsReadsProvider::new(self.cases.clone()))
    }
}

impl Module for AdminModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone(), self.metrics.clone())
    }

    fn jobs(&self, jobs: &mut JobRegistry, _outbox: &dyn EventRouter) -> Result<(), QueueError> {
        {
            let metrics = self.metrics.clone();
            jobs.register_typed(
                METRICS_DAILY,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let metrics = metrics.clone();
                    async move { metrics.run_metrics_daily().await }
                },
            )?;
            jobs.schedule(
                METRICS_DAILY_SCHEDULE,
                METRICS_DAILY_CRON,
                METRICS_DAILY,
                &serde_json::Value::Null,
            )?;
        }
        {
            let metrics = self.metrics.clone();
            jobs.register_typed(
                METRICS_BACKFILL,
                HandlerOptions::default(),
                move |payload: MetricsBackfillPayload, _job| {
                    let metrics = metrics.clone();
                    async move { metrics.run_metrics_backfill(payload).await }
                },
            )?;
        }
        // ADM-42: an empty daily_metrics at start-up queues one backfill. `jobs` is called once at
        // boot by `rb_app::run` (never by the offline OpenAPI export); the check runs beside it.
        if let Ok(rt) = tokio::runtime::Handle::try_current() {
            let metrics = self.metrics.clone();
            rt.spawn(async move { metrics.initial_backfill().await });
        }
        // gen:jobs
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP by crates/app/tests/admin_http.rs (every admin-auth operation is served, 22 operations in rbac_matrix_every_role_and_operation): router exposes the operations of the module under tag admin-auth"]
    fn router_operations() {}

    #[test]
    #[ignore = "covered over HTTP by crates/app/tests/admin_http.rs (staff token accepted, member token refused in rbac_matrix_every_role_and_operation): AdminModule::new binds the admin validator; AdminAuth accepts a staff token and refuses a member token"]
    fn binds_admin_validator() {}
}
