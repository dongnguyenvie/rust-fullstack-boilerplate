//! `rb_mod_photos`: the member photo gallery: uploads through the files module, order, delete and
//! the first-photo reads other modules consume (PHO-1..12, ENG-342).
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file on [`app::UseCases`].
//! - [`infra`]: the sqlx repository.
//! - [`http`]: one file per operation (handler, query / path / body DTOs), plus the router.
//!
//! `PhotosModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

pub use app::{Blocks, Consumers, Files, Members, PhotosProvider};

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};

use crate::app::{Components, UseCases};

/// The module name: the tag of its operations and its job lane.
pub const NAME: &str = "photos";

/// The photos module, built once at boot by `rb_app::modules::photos`.
pub struct PhotosModule {
    cases: Arc<UseCases>,
}

impl PhotosModule {
    /// Wires the use cases on the shared components and the providers it consumes.
    pub fn new(deps: &Deps, consumers: Consumers) -> Self {
        Self {
            cases: Arc::new(UseCases::new(Components {
                repo: Arc::new(infra::PgPhotos),
                db: deps.db.clone(),
                clock: deps.clock.clone(),
                storage: deps.storage.clone(),
                images: deps.images.clone(),
                guards: deps.guards.clone(),
                consumers,
                cdn_url: deps.config.storage.photo_cdn_url.clone(),
            })),
        }
    }

    /// The provider users (first photo, export), the console and moderation consume.
    pub fn provider(&self) -> Arc<PhotosProvider> {
        Arc::new(PhotosProvider::new(self.cases.clone()))
    }
}

impl Module for PhotosModule {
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
    #[ignore = "test ticket: router exposes the operations of the module under tag photos"]
    fn router_operations() {}
}
