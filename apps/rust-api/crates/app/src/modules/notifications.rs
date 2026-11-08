//! Registration of `rb_mod_notifications` (ENG-584).

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module};
use rb_mod_notifications::{Consumers, NotificationsModule};

use crate::adapters::{NotificationsChats, NotificationsSafety, NotificationsUsers};

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(NotificationsModule::new(deps, consumers(deps)))
}

/// The providers the notifications module consumes.
fn consumers(deps: &Deps) -> Consumers {
    Consumers {
        accounts: Arc::new(NotificationsUsers::new(deps)),
        blocks: Arc::new(NotificationsSafety::new(deps)),
        chats: Arc::new(NotificationsChats),
    }
}
