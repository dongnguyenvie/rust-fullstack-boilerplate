//! `rb_mod_chats`: 1-1 conversations between members, text and photo messages, send, unsend, chat
//! photo uploads and their realtime events (chats.md CHA-1..127, ENG-342). Port of Go
//! `apps/api/module/chats` parts A and B (RB-7.4, RB-7.5): read marks, typing, viewing, unread summary,
//! retention, export and admin counts.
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

use rb_kernel_platform::{Deps, EventRouter, JobRegistry, Module, ModuleRouter, QueueError};

pub use crate::app::{
    Announcer, Blocks, Card, ChatStats, ChatsProvider, Consumers, ExportMessage, Files, Gate,
    Members, Photos, ReadReceipt, TypingChange, UnreadCounts, UnreadRow, UploadRequest, UploadSlot,
    UploadedFile, unread_counts,
};
use crate::app::{Components, UseCases};
use crate::domain::jobs::{CHATS_RETENTION, CHATS_RETENTION_SCHEDULE_ID};
pub use crate::http::ChatsRealtime;
use rb_infra_queue::HandlerOptions;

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
                cache: deps.cache.clone(),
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
        deps.cache.clone(),
    ))
}

impl Module for ChatsModule {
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
                CHATS_RETENTION,
                HandlerOptions::default(),
                move |_payload: serde_json::Value, _job| {
                    let cases = cases.clone();
                    async move { cases.run_chats_retention().await }
                },
            )?;
            jobs.schedule(
                CHATS_RETENTION_SCHEDULE_ID,
                "0 3 * * *",
                CHATS_RETENTION,
                &serde_json::Value::Null,
            )?;
        }
        // gen:jobs
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: router exposes the seven operations under tag chats"]
    fn router_operations() {}
}
