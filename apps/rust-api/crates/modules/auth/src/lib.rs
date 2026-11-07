//! `rb_mod_auth`: sessions (issue, refresh, list, revoke, sign out), consent to the legal
//! documents, the member token validator every `MemberAuth` runs, and the auth events. Port of Go
//! `apps/api/module/auth` (RB-3.3, ACC-25..27, ACC-30.., ACC-90..96), email and phone OTP sign-in
//! (RB-3.4, ACC-1..11, ACC-70..74, ACC-150..160); the provider sign-ins come with RB-3.5.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `AuthModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};

pub use crate::app::{
    AccountsProvider, BanListChecker, ConsentProvider, Consumers, Legal, LegalVersions,
    MemberTokenValidator, Members, SanctionAppeals, SubscriptionsReadsProvider,
};
use crate::app::{Components, Settings, UseCases};
/// The DTOs and topics of the module, for `rb_app` adapters.
pub use rb_mod_auth_port as port;
/// The member shape of [`Members`], from the users port.
pub use rb_mod_users_port::{AuthMember, CreateAuthMemberError};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "auth";

/// The consent check alone, without the members or the guards: what the users module consumes
/// (`adapters/users_auth.rs`), so building it never builds the auth module.
pub fn consent_provider(deps: &Deps, legal: Arc<dyn Legal>) -> Arc<ConsentProvider> {
    Arc::new(ConsentProvider::new(
        Arc::new(infra::PgStore),
        deps.db.clone(),
        deps.cache.clone(),
        legal,
    ))
}

/// The auth module, built once at boot by `rb_app::modules::auth`.
pub struct AuthModule {
    cases: Arc<UseCases>,
}

impl AuthModule {
    /// Wires the repository and the use cases and binds the member validator into the shared
    /// guards. Built once per process: a second build keeps the first validator and logs.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        let auth = &deps.config.auth;
        let cases = Arc::new(UseCases::new(Components {
            repo: Arc::new(infra::PgStore),
            db: deps.db.clone(),
            clock: deps.clock.clone(),
            cache: deps.cache.clone(),
            events: deps.events.clone(),
            limiter: deps.ratelimit.clone(),
            tokens: deps.tokens.clone(),
            guards: deps.guards.clone(),
            mail: deps.mail.clone(),
            sms: deps.sms.clone(),
            analytics: deps.analytics.clone(),
            settings: Settings {
                access_ttl: auth.access_ttl,
                refresh_ttl: auth.refresh_ttl,
                max_sessions: auth.max_sessions,
                otp_secret: auth
                    .otp_secret
                    .as_ref()
                    .map(|s| s.expose().clone())
                    .unwrap_or_default(),
                allowed_countries: deps.config.sms.allowed_countries.clone(),
            },
            consents: consent_provider(deps, consumers.legal.clone()),
            consumers,
        }));
        if let Err(e) = deps
            .guards
            .bind_member(Arc::new(MemberTokenValidator::new(cases.clone())))
        {
            tracing::warn!(error = %e, "auth: member validator not bound");
        }
        Self { cases }
    }

    /// The provider the users module consumes (RB-3.6 and RB-3.7 adapt it).
    pub fn accounts(&self) -> Arc<AccountsProvider> {
        Arc::new(AccountsProvider::new(self.cases.clone()))
    }

    /// The provider the subscriptions module consumes (RB-7.8 adapts it).
    pub fn subscriptions_reads(&self) -> Arc<SubscriptionsReadsProvider> {
        Arc::new(SubscriptionsReadsProvider::new(self.cases.clone()))
    }
}

impl Module for AuthModule {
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
    #[ignore = "test ticket: router exposes the operations of the module under tag auth"]
    fn router_operations() {}

    #[test]
    #[ignore = "test ticket: AuthModule::new binds the member validator into Guards"]
    fn binds_member_validator() {}
}
