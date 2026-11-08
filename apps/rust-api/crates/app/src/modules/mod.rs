//! The module list (ENG-584): every domain module of the process, in dependency order (a module
//! comes after the modules whose ports it consumes).
//!
//! Adding a module `<m>`:
//! 1. a registration file `modules/<m>.rs` with `pub(super) fn module(deps: &Deps) -> Box<dyn
//!    Module>`: it takes the [`Deps`] fields the module needs and the adapters of
//!    [`crate::adapters`] for the ports it consumes;
//! 2. `mod <m>;` below and one line `<m>::module(deps),` in [`build`].
//!
//! Each module edits only its own file and its own line, so parallel work merges cleanly
//! (ENG-537).

use rb_kernel_platform::{Deps, Module};

mod admin;
mod appconfig;
mod auth;
mod chats;
mod files;
mod moderation;
mod notifications;
mod photos;
mod realtime;
mod safety;
mod subscriptions;
mod support;
mod users;

pub(crate) use moderation::consumers as moderation_consumers;
pub(crate) use users::consumers as users_consumers;

/// The modules of the process, in dependency order.
pub fn build(deps: &Deps) -> Vec<Box<dyn Module>> {
    vec![
        appconfig::module(deps),
        users::module(deps),
        auth::module(deps),
        admin::module(deps),
        realtime::module(deps),
        files::module(deps),
        support::module(deps),
        photos::module(deps),
        notifications::module(deps),
        safety::module(deps),
        chats::module(deps),
        subscriptions::module(deps),
        moderation::module(deps),
    ]
}
