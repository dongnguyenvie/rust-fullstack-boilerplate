//! `rb_mod_realtime`: the member WebSocket `GET /v1/realtime` (the token offered as a subprotocol,
//! the member guard, the upgrade on `rb_infra_realtime`), the catalog of the events the modules
//! push, and the listeners that close the sockets of a session that ended. Port of Go
//! `apps/api/module/realtime` (RB-6.1; ENG-36, ENG-37, ENG-590).
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: constants and the session event, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: nothing stored; the hub keeps the sockets.
//! - [`http`]: the `realtime` operation, plus the router.
//!
//! `RealtimeModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_infra_events::listen;
use rb_infra_queue::{JobRegistry, QueueError};
use rb_kernel_platform::{Deps, EventRouter, Module, ModuleRouter};
use rb_mod_auth_port::{SIGNED_OUT, SIGNED_OUT_EVERYWHERE};
use rb_mod_realtime_port::{Event, Source};
use rb_mod_users_port::DELETED;

use crate::app::{GuardsCheck, UseCases};
use crate::domain::{LANE, SessionEnded};
use rb_mod_moderation_port::{ACTION_TAKEN, ActionTaken};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "realtime";

/// What the realtime module consumes (ENG-583): the modules that push events, documented on
/// `GET /v1/realtime`.
pub struct Providers {
    /// The modules that push events (chats).
    pub sources: Vec<Arc<dyn Source>>,
}

/// The realtime module, built once at boot by `rb_app::modules::realtime`.
pub struct RealtimeModule {
    cases: Arc<UseCases>,
    events: Vec<Event>,
}

impl RealtimeModule {
    /// Wires the use cases on the shared components and plugs the per-ping session check into the
    /// hub (the member guard on the socket's token).
    pub fn new(deps: &Deps, providers: Providers) -> Self {
        deps.hub
            .set_session_check(Arc::new(GuardsCheck(deps.guards.clone())));
        Self {
            cases: Arc::new(UseCases::new(
                deps.guards.clone(),
                deps.hub.clone(),
                deps.realtime_closer.clone(),
            )),
            events: app::catalog::catalog(&providers.sources),
        }
    }
}

impl Module for RealtimeModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone(), &self.events)
    }

    /// The listeners that close sockets (ENG-37); each event runs once per deployment (ENG-474).
    /// A single-device sign-out closes only that session's sockets; the per-ping check closes a
    /// revoked session even if an event is late.
    fn jobs(&self, jobs: &mut JobRegistry, outbox: &dyn EventRouter) -> Result<(), QueueError> {
        {
            let cases = self.cases.clone();
            listen(jobs, outbox, LANE, SIGNED_OUT, move |e: SessionEnded, d| {
                let cases = cases.clone();
                async move { cases.close_session(e, d).await }
            })?;
        }
        for topic in [SIGNED_OUT_EVERYWHERE, DELETED] {
            let cases = self.cases.clone();
            listen(jobs, outbox, LANE, topic, move |e: SessionEnded, d| {
                let cases = cases.clone();
                async move { cases.close_member(e, d).await }
            })?;
        }
        // `moderation.actionTaken` closes the sockets of a SUSPEND / BAN.
        {
            let cases = self.cases.clone();
            listen(
                jobs,
                outbox,
                LANE,
                ACTION_TAKEN,
                move |event: ActionTaken, _delivery| {
                    let cases = cases.clone();
                    async move { cases.on_action_taken(event).await }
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
    #[ignore = "test ticket: router exposes realtime under tag realtime with a 101 oneOf"]
    fn router_operations() {}

    #[test]
    #[ignore = "test ticket: signedOut closes one session, signedOutEverywhere and deleted close the member"]
    fn listeners_close_sockets() {}

    #[test]
    #[ignore = "test ticket: token_from_protocols and refusal of a bad token before the upgrade"]
    fn socket_token() {}
}
