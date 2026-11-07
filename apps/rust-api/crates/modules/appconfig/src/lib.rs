//! `rb_mod_appconfig`: the reference module (RB-1.16): the public reads `appStatus`,
//! `legalDocumentVersions` and `legalDocument`, and the [`Legal`](rb_mod_appconfig_port::Legal)
//! provider other modules consume through `rb_mod_appconfig_port`. Port of Go
//! `apps/api/module/appconfig`; admin operations come with the admin plan.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file; the traits it needs (the repository) are declared in
//!   `app::ports`, so the use cases never see sqlx.
//! - [`infra`]: the sqlx repository that implements those traits.
//! - [`http`]: one file per operation (handler, query / path / response DTOs), plus the router.
//!
//! `AppConfigModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;
mod legal_provider;

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};
use rb_mod_appconfig_port::Legal;

use crate::app::UseCases;
use crate::legal_provider::LegalProvider;

/// The module name: the tag of its operations.
pub const NAME: &str = "appconfig";

/// The appconfig module, built once at boot by `rb_app::modules::appconfig`.
pub struct AppConfigModule {
    cases: Arc<UseCases>,
}

impl AppConfigModule {
    /// Wires the repository and the use cases on the shared components.
    pub fn new(deps: &Deps) -> Self {
        let repo = Arc::new(infra::PgStore);
        Self {
            cases: Arc::new(UseCases::new(
                repo,
                deps.db.clone(),
                deps.cache.clone(),
                deps.clock.clone(),
            )),
        }
    }

    /// The provider other modules consume through the port crate.
    pub fn legal(&self) -> Arc<dyn Legal> {
        Arc::new(LegalProvider::new(self.cases.clone()))
    }
}

impl Module for AppConfigModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: router exposes appStatus, legalDocumentVersions and legalDocument under tag appconfig"]
    fn router_operations() {}
}
