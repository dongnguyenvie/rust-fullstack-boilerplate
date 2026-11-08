//! `rb_mod_moderation` consumes the reports of the safety module for the appeal queue (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_db::Db;
use rb_kernel_platform::Deps;
use rb_mod_moderation::Reports;
use rb_mod_moderation::domain::ReportSummary;
use rb_mod_safety::SafetyProvider;

pub struct ModerationReports {
    safety: SafetyProvider,
    db: Db,
}

impl ModerationReports {
    pub fn new(deps: &Deps) -> Self {
        Self {
            safety: rb_mod_safety::provider(deps),
            db: deps.db.clone(),
        }
    }
}

#[async_trait]
impl Reports for ModerationReports {
    async fn reports_about(
        &self,
        user_ids: &[String],
        per_member: i64,
    ) -> Result<Vec<ReportSummary>, AppError> {
        let repo = self.safety.moderation();
        let rows = repo
            .reports_about_members(self.db.conn(), user_ids, per_member)
            .await?;
        let ids: Vec<String> = rows.iter().map(|r| r.id.clone()).collect();
        let counts = if ids.is_empty() {
            Default::default()
        } else {
            repo.evidence_counts(self.db.conn(), &ids).await?
        };
        Ok(rows
            .into_iter()
            .map(|r| ReportSummary {
                evidence_count: counts.get(&r.id).copied().unwrap_or(0),
                id: r.id,
                reported_id: r.reported_id,
                reasons: r.reasons,
                details: r.details,
                status: r.status,
                resolution: r.resolution,
                created_at: r.created_at,
            })
            .collect())
    }
}
