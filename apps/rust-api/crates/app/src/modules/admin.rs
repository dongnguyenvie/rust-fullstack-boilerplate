//! Registration of `rb_mod_admin` (ENG-584).

use rb_kernel_platform::{Deps, Module};
use rb_mod_admin::AdminModule;

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(AdminModule::new(
        deps,
        crate::adapters::admin_users_consumers(),
    ))
}
