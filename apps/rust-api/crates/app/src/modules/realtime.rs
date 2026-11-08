//! Registration of `rb_mod_realtime` (ENG-584).

use rb_kernel_platform::{Deps, Module};
use rb_mod_realtime::{Providers, RealtimeModule};

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    // TODO(RB-7.4): chats joins `sources` with its realtime events.
    Box::new(RealtimeModule::new(deps, Providers { sources: vec![] }))
}
