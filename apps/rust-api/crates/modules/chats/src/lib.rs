//! `rb_mod_chats`: 1-1 conversations between members, text and photo messages, send, unsend, chat
//! photo uploads and their realtime events (chats.md CHA-1..127, ENG-342). Port of Go
//! `apps/api/module/chats` part A (RB-7.4); read marks, typing, viewing, photo moderation, retention
//! and export come with RB-7.5.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `ChatsModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};

pub use crate::app::{
    Announcer, Blocks, Card, ChatsProvider, Consumers, Files, Gate, Members, Photos, UploadRequest,
    UploadSlot, UploadedFile,
};
use crate::app::{Components, UseCases};
pub use crate::http::ChatsRealtime;

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "chats";

/// The chats module, built once at boot by `rb_app::modules::chats`.
pub struct ChatsModule {
    cases: Arc<UseCases>,
}

impl ChatsModule {
    /// Wires the use cases on the shared components and the providers it consumes.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        Self {
            cases: Arc::new(UseCases::new(Components {
                repo: Arc::new(infra::PgChats),
                db: deps.db.clone(),
                clock: deps.clock.clone(),
                events: deps.events.clone(),
                limiter: deps.ratelimit.clone(),
                analytics: deps.analytics.clone(),
                announcer: Arc::new(http::HubAnnouncer::new(deps.realtime.clone())),
                guards: deps.guards.clone(),
                consumers,
            })),
        }
    }
}

/// The conversation reads other modules consume; it needs `Deps` only, so safety and notifications
/// adapters build it without a cycle (ENG-583).
pub fn provider(deps: &Deps) -> Arc<ChatsProvider> {
    Arc::new(ChatsProvider::new(
        Arc::new(infra::PgChats),
        deps.db.clone(),
    ))
}

impl Module for ChatsModule {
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
    #[ignore = "test ticket: router exposes the seven operations under tag chats"]
    fn router_operations() {}
}
