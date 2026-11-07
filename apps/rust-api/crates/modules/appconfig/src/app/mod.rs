//! The use cases, one per file. [`UseCases`] holds what they share (the repository, the pool, the
//! cache, the clock) and each use case is one method in its own file.

mod app_status;
mod cache;
mod consent_versions;
mod legal_document;
mod legal_provider;
mod legal_versions;
pub mod ports;
mod reader;

use std::sync::Arc;

use rb_infra_cache::Cache;
use rb_kernel_core::Clock;
use rb_kernel_db::Db;

pub use app_status::Status;
pub use consent_versions::Consents;
pub use legal_provider::LegalProvider;
pub use ports::Repository;

/// The use cases of the module on their shared components.
pub struct UseCases {
    repo: Arc<dyn Repository>,
    db: Db,
    cache: Arc<dyn Cache>,
    clock: Arc<dyn Clock>,
}

impl UseCases {
    /// Binds the use cases to their components.
    pub fn new(
        repo: Arc<dyn Repository>,
        db: Db,
        cache: Arc<dyn Cache>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self {
            repo,
            db,
            cache,
            clock,
        }
    }
}
