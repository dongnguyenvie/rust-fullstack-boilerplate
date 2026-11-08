//! `rb_mod_moderation` consumes the staff accounts of the admin module (ENG-583): moderators carry
//! no name, the console shows their email.

use std::collections::HashMap;
use std::sync::{Arc, OnceLock};

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_admin::AdminModule;
use rb_mod_admin::app::ModerationReadsProvider;
use rb_mod_moderation::Staff;

use super::{admin_users_consumers, metric_sources};

/// The staff reads, from an admin module built on the first call (admin comes first in the module
/// list but its handle is not shared across registrations).
// TODO(RB-7.6): the built admin module binds its staff validator into the shared guards a second
// time (the first build wins and logs); a `moderation_reads(deps)` helper in `rb_mod_admin`, like
// `rb_mod_auth::consent_provider`, removes the extra build.
pub struct ModerationAdmin {
    deps: Deps,
    reads: OnceLock<Arc<ModerationReadsProvider>>,
}

impl ModerationAdmin {
    pub fn new(deps: &Deps) -> Self {
        Self {
            deps: deps.clone(),
            reads: OnceLock::new(),
        }
    }

    fn reads(&self) -> &Arc<ModerationReadsProvider> {
        self.reads.get_or_init(|| {
            AdminModule::with_sources(
                &self.deps,
                admin_users_consumers(&self.deps),
                metric_sources(&self.deps),
            )
            .moderation_reads()
        })
    }
}

#[async_trait]
impl Staff for ModerationAdmin {
    async fn emails(&self, ids: &[String]) -> Result<HashMap<String, String>, AppError> {
        self.reads().staff_emails(ids).await
    }
}
