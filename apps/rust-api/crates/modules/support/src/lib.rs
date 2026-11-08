//! `rb_mod_support`: member support and feedback requests, private screenshots, the staff queue and the
//! support mails (APP-15..20b, Go `module/support`).
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `SupportModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

/// The port types of the traits in [`app`], re-exported so the adapters in `rb_app` name them (ENG-581).
pub use rb_mod_files_port::{FileRef, PresignRequest, UploadRef};
pub use rb_mod_users_port::support::SupportMember;

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};

use crate::app::{Components, Files, Members, Staff, UseCases};
use crate::domain::jobs::{MAIL, MailPayload};
use rb_infra_queue::HandlerOptions;

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "support";

/// What the module consumes of other modules, adapted by `rb_app` (ENG-583).
pub struct Providers {
    pub files: Arc<dyn Files>,
    pub members: Arc<dyn Members>,
    pub staff: Arc<dyn Staff>,
}

/// The support module, built once at boot by `rb_app::modules::support`.
pub struct SupportModule {
    cases: Arc<UseCases>,
}

impl SupportModule {
    /// Wires the use cases on the shared components.
    pub fn new(deps: &Deps, providers: Providers) -> Self {
        Self {
            cases: Arc::new(UseCases::new(Components {
                repo: Arc::new(infra::PgSupport),
                db: deps.db.clone(),
                clock: deps.clock.clone(),
                jobs: deps.jobs.clone(),
                files: providers.files,
                members: providers.members,
                staff: providers.staff,
                audit: deps.audit.clone(),
                mail: deps.mail.clone(),
                limiter: deps.ratelimit.clone(),
                guards: deps.guards.clone(),
                inbox_email: deps
                    .config
                    .app
                    .support_inbox_email
                    .clone()
                    .unwrap_or_default(),
                admin_url: format!(
                    "{}/admin/support",
                    deps.config.http.public_web_url.trim_end_matches('/')
                ),
            })),
        }
    }
}

impl Module for SupportModule {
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
                MAIL,
                HandlerOptions::default(),
                move |payload: MailPayload, _job| {
                    let cases = cases.clone();
                    async move { cases.run_mail(payload).await }
                },
            )?;
        }
        // gen:jobs
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): router exposes the operations of the module under tag support"]
    fn router_operations() {}
}
