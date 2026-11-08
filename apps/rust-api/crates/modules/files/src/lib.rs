//! `rb_mod_files`: presigned uploads, their confirmation, orphan cleanup and the files provider
//! other modules consume (ENG-342).
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `FilesModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

pub use app::FilesProvider;
/// The port DTO `rb_app` adapts `FilesProvider` with (ENG-581: `rb_app` reaches ports through the module).
pub use rb_mod_files_port::PresignRequest;

use std::sync::Arc;

use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};

use crate::app::{Components, UseCases};
use crate::domain::jobs::CLEANUP_ORPHANS;
use rb_infra_queue::HandlerOptions;

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "files";

/// The files module, built once at boot by `rb_app::modules::files`.
pub struct FilesModule {
    cases: Arc<UseCases>,
}

impl FilesModule {
    /// Wires the use cases on the shared components.
    pub fn new(deps: &Deps) -> Self {
        Self {
            cases: Arc::new(UseCases::new(Components {
                repo: Arc::new(infra::PgFiles),
                db: deps.db.clone(),
                clock: deps.clock.clone(),
                storage: deps.storage.clone(),
                guards: deps.guards.clone(),
                public_url: deps.config.storage.public_url.clone().unwrap_or_default(),
                key_prefix: deps.config.storage.key_prefix.clone(),
                presign_ttl: deps.config.storage.presign_ttl,
            })),
        }
    }

    /// The provider support, chats, photos and the users export consume (RB-5.2, RB-7).
    pub fn provider(&self) -> Arc<FilesProvider> {
        Arc::new(FilesProvider::new(self.cases.clone()))
    }
}

impl Module for FilesModule {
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
                CLEANUP_ORPHANS,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_cleanup_orphans().await }
                },
            )?;
            jobs.schedule(
                "files.cleanup-orphans-schedule",
                "0 * * * *",
                CLEANUP_ORPHANS,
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
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): router exposes the operations of the module under tag files"]
    fn router_operations() {}
}
