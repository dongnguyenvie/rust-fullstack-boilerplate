//! Registration of `rb_mod_admin` (ENG-584).

use rb_kernel_platform::{Deps, Module};
use rb_mod_admin::AdminModule;

use crate::adapters::metric_sources;

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(AdminModule::with_sources(
        deps,
        crate::adapters::admin_users_consumers(deps),
        metric_sources(deps),
    ))
}
