//! The "reports" block of the console member page (Go `transport/http/sections.go`), as the JSON the
//! admin module embeds in the member detail.

use std::sync::Arc;

use rb_kernel_core::AppError;

use super::queue_schemas::ReportsSectionBody;
use crate::app::UseCases;

/// Reads the "reports" block of a member.
pub struct ReportsSectionProvider {
    cases: Arc<UseCases>,
}

impl ReportsSectionProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// `{reports, made, flags}` of the member.
    pub async fn load(&self, user_id: &str) -> Result<serde_json::Value, AppError> {
        let view = self.cases.reports_section(user_id).await?;
        serde_json::to_value(ReportsSectionBody::from(view)).map_err(AppError::internal)
    }
}
