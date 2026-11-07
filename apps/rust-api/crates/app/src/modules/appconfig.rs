//! Registration of `rb_mod_appconfig` (ENG-584): the reference module, no provider consumed.

use rb_kernel_platform::{Deps, Module};
use rb_mod_appconfig::AppConfigModule;

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(AppConfigModule::new(deps))
}
