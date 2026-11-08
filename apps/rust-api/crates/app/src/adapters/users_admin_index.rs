//! `rb_mod_users` consumes the member search filters and list marks of subscriptions and
//! moderation (ENG-583, Go `AdminUserIndex`, ADM-8, ADM-9).

use std::collections::HashSet;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_users::AdminIndex;

/// No report, flag or paid entitlement until those modules are ported.
pub struct UsersAdminIndex;

#[async_trait]
impl AdminIndex for UsersAdminIndex {
    // TODO(RB-7.7): the reported member of a report id (moderation).
    async fn reported_user_of(&self, _report_id: &str) -> Result<Option<String>, AppError> {
        Ok(None)
    }

    // TODO(RB-7.8): the ids with an active or grace entitlement (subscriptions).
    async fn paid_among(
        &self,
        _ids: &[String],
        _tier: Option<&str>,
    ) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }

    // TODO(RB-7.6): the ids with an unresolved automatic flag (moderation).
    async fn flagged_among(&self, _ids: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }

    // TODO(RB-7.7): the ids with an open report against them (moderation).
    async fn open_reported_among(&self, _ids: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
}
