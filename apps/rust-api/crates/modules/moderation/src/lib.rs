//! `rb_mod_moderation`: actions, the ban list, notices and the suspension jobs (moderation.md MOD-16..22).
//!
//! Port of Go `apps/api/module/moderation` (RB-7.6); appeals and the report queues follow (RB-7.7).
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `ModerationModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};

use crate::app::{Components, UseCases};
use crate::domain::jobs::{END_SUSPENSION, EndSuspensionPayload};
use crate::domain::jobs::{SWEEP_CLAIMS, SWEEP_CLAIMS_CRON, SWEEP_SUSPENSION};
pub use crate::http::sections::ReportsSectionProvider;
use rb_infra_queue::HandlerOptions;

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "moderation";

pub use crate::app::{
    Accounts, AddBanEntryInput, AdminSections, AppealOffer, AppealOffers, BanHit, BanQuery,
    Consumers, Flags, MemberInfo, ModerationProvider, Reports, Staff,
};

/// The sign-in appeal offers auth reads (MOD-80, MOD-81), on the account reads of `accounts`.
pub fn appeal_offers(deps: &Deps, accounts: Arc<dyn Accounts>) -> AppealOffers {
    AppealOffers::new(
        Arc::new(infra::PgStore),
        deps.db.clone(),
        deps.cache.clone(),
        accounts,
        provider(deps),
    )
}

/// The sanctions and ban-list blocks of the console member page.
pub fn admin_sections(deps: &Deps, accounts: Arc<dyn Accounts>) -> AdminSections {
    AdminSections::new(
        Arc::new(infra::PgStore),
        deps.db.clone(),
        accounts,
        ban_secret(deps),
    )
}

/// The "reports" block of the console member page, on its own use cases.
pub fn reports_section(deps: &Deps, consumers: Consumers) -> ReportsSectionProvider {
    ReportsSectionProvider::new(ModerationModule::new(deps, consumers).cases)
}

/// The HMAC key of the ban list; the config check refuses a boot without it in production.
fn ban_secret(deps: &Deps) -> Vec<u8> {
    deps.config
        .auth
        .ban_list_secret
        .as_ref()
        .map(|s| s.expose().as_bytes().to_vec())
        .unwrap_or_default()
}

/// The cross-module surface of moderation, built from `Deps` alone (ENG-583).
pub fn provider(deps: &Deps) -> ModerationProvider {
    ModerationProvider::new(Arc::new(infra::PgStore), deps.db.clone(), ban_secret(deps))
}

/// The moderation module, built once at boot by `rb_app::modules::moderation`.
pub struct ModerationModule {
    cases: Arc<UseCases>,
}

impl ModerationModule {
    /// Wires the use cases on the shared components.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        Self {
            cases: Arc::new(UseCases::new(Components {
                repo: Arc::new(infra::PgStore),
                db: deps.db.clone(),
                clock: deps.clock.clone(),
                jobs: deps.jobs.clone(),
                events: deps.events.clone(),
                audit: deps.audit.clone(),
                guards: deps.guards.clone(),
                ban_secret: ban_secret(deps),
                cache: deps.cache.clone(),
                limiter: deps.ratelimit.clone(),
                mail: deps.mail.clone(),
                web_url: deps.config.http.public_web_url.clone(),
                storage: deps.storage.clone(),
                consumers,
            })),
        }
    }
}

impl Module for ModerationModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone())
    }

    fn jobs(&self, jobs: &mut JobRegistry, _outbox: &dyn EventRouter) -> Result<(), QueueError> {
        {
            let cases = self.cases.clone();
            jobs.register_typed(
                END_SUSPENSION,
                HandlerOptions::default(),
                move |payload: EndSuspensionPayload, _job| {
                    let cases = cases.clone();
                    async move { cases.run_end_suspension(payload).await }
                },
            )?;
        }
        {
            let cases = self.cases.clone();
            jobs.register_typed(
                SWEEP_SUSPENSION,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_sweep_suspension().await }
                },
            )?;
            jobs.schedule(
                "moderation.sweep-suspension-schedule",
                "0 * * * *",
                SWEEP_SUSPENSION,
                &serde_json::json!({}),
            )?;
        }
        {
            let cases = self.cases.clone();
            jobs.register_typed(
                SWEEP_CLAIMS,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_sweep_claims().await }
                },
            )?;
            jobs.schedule(
                "moderation.sweep-claims-schedule",
                SWEEP_CLAIMS_CRON,
                SWEEP_CLAIMS,
                &serde_json::json!({}),
            )?;
        }
        // gen:jobs
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: router exposes the operations of the module under tag moderation"]
    fn router_operations() {}
}
