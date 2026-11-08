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

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};

use crate::app::{
    AdminTokenValidator, Components, Consumers, ModerationReadsProvider,
    NotificationsReadsProvider, UseCases,
};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "admin";

/// The admin module, built once at boot by `rb_app::modules::admin`.
pub struct AdminModule {
    cases: Arc<UseCases>,
}

impl AdminModule {
    /// Wires the repository and the use cases and binds the staff validator into the shared
    /// guards. Built once per process: a second build keeps the first validator and logs.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        let cases = Arc::new(UseCases::new(Components {
            repo: Arc::new(infra::PgStore),
            db: deps.db.clone(),
            clock: deps.clock.clone(),
            tokens: deps.tokens.clone(),
            hasher: deps.hasher.clone(),
            cipher: deps.cipher.clone(),
            audit: deps.audit.clone(),
            limiter: deps.ratelimit.clone(),
            guards: deps.guards.clone(),
            consumers,
        }));
        if let Err(e) = deps
            .guards
            .bind_admin(Arc::new(AdminTokenValidator::new(cases.clone())))
        {
            tracing::warn!(error = %e, "admin: staff validator not bound");
        }
        Self { cases }
    }
}

impl AdminModule {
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
        http::router(self.cases.clone())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: router exposes the operations of the module under tag admin-auth"]
    fn router_operations() {}

    #[test]
    #[ignore = "test ticket: AdminModule::new binds the admin validator; AdminAuth accepts a staff token and refuses a member token"]
    fn binds_admin_validator() {}
}
