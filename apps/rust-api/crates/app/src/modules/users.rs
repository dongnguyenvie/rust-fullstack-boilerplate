//! Registration of `rb_mod_users` (ENG-584).

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module};
use rb_mod_users::{Consumers, UsersModule};

use crate::adapters::{UsersAuth, UsersPhotos, UsersSafety};

pub(super) fn module(deps: &Deps) -> Box<dyn Module> {
    Box::new(UsersModule::new(
        deps,
        Consumers {
            consent: Arc::new(UsersAuth),
            blocks: Arc::new(UsersSafety),
            photos: Arc::new(UsersPhotos),
        },
    ))
}
