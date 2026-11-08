//! Registration of `rb_mod_auth` (ENG-584).

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module};
use rb_mod_auth::{AuthModule, Consumers};

use crate::adapters::{AuthAppConfig, AuthModeration, AuthUsers};

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(AuthModule::new(
        deps,
        Consumers {
            members: Arc::new(AuthUsers::new(deps)),
            legal: Arc::new(AuthAppConfig::new(deps)),
            ban_list: Arc::new(AuthModeration::new(deps)),
            appeals: Arc::new(AuthModeration::new(deps)),
        },
    ))
}
