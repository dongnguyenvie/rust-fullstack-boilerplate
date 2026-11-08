//! `reportUser` (Go `biz/report_user.go`, SAF-9..17): the report, its evidence and the block in one
//! transaction.

use chrono::{DateTime, Duration, Utc};
use rb_infra_ratelimit::Rule;
use rb_kernel_core::enums::{
    MemberStatus, ModerationPriority, ReportContext, ReportReason, ReportStatus, UserFlagType,
};
use rb_kernel_core::{AppError, ids};
use rb_mod_safety_port::Reported;
use rb_mod_safety_port::rate_limits::REPORTS_PER_DAY;
use serde_json::json;

use super::UseCases;
use crate::domain::constants::{
    DAY, LOW_TRUST_DISMISSED, LOW_TRUST_WINDOW, REPORT_MERGE_WINDOW, URGENT_REASONS,
};
use crate::domain::{Block, Report, errors};

/// A filing (SAF-9).
#[derive(Debug, Clone)]
pub struct ReportUserInput {
    pub user_id: String,
    pub reason: ReportReason,
    pub details: String,
    pub context: ReportContext,
    pub conversation_id: Option<String>,
}

fn secs(d: std::time::Duration) -> Duration {
    Duration::from_std(d).unwrap_or_default()
}

impl UseCases {
    /// Files the report of `reporter_id`.
    pub async fn report_user(
        &self,
        reporter_id: &str,
        input: ReportUserInput,
    ) -> Result<(), AppError> {
        let details = input.details.trim().to_owned();
        if input.reason == ReportReason::Other && details.is_empty() {
            return Err(errors::details_required());
        }
        if !ids::valid(&input.user_id) {
            return Err(errors::not_found());
        }
        self.assert_target(reporter_id, &input.user_id).await?;
        let res = self
            .limiter
            .allow(
                &format!("safety:rl:report:{reporter_id}"),
                Rule {
                    limit: REPORTS_PER_DAY,
                    window: DAY,
                },
            )
            .await
            .map_err(AppError::internal)?;
        if !res.allowed {
            self.core
                .raise_flag_quietly(
                    reporter_id,
                    UserFlagType::RateLimited.as_str(),
                    ModerationPriority::Normal.as_str(),
                    Some(json!({ "cap": "reports.perDay" })),
                )
                .await;
            return Err(AppError::rate_limited());
        }

        let conv_id = self
            .conversation_for(
                reporter_id,
                &input.user_id,
                input.context,
                input.conversation_id.as_deref(),
            )
            .await?;
        let ev = self
            .take_evidence(&input.user_id, conv_id.as_deref())
            .await?;
        let low_trust = self.is_low_trust(reporter_id).await?;

        let now = self.clock.now();
        let repo = self.core.repo();
        let mut tx = self.db.begin().await?;
        let block_created = repo
            .create_block(
                tx.conn(),
                &Block {
                    id: ids::new_string(),
                    blocker_id: reporter_id.to_owned(),
                    blocked_id: input.user_id.clone(),
                    created_at: now,
                },
            )
            .await?;
        let report = self
            .file_or_merge(
                &mut tx,
                reporter_id,
                &input,
                &details,
                conv_id,
                low_trust,
                now,
            )
            .await?;
        let snap = ev.row(&report.id, now)?;
        repo.create_snapshot(tx.conn(), &snap).await?;
        self.publish_new_block(&mut tx, reporter_id, &input.user_id, block_created)
            .await?;
        self.publish_reported(
            &mut tx,
            &Reported {
                report_id: report.id.clone(),
                reporter_id: reporter_id.to_owned(),
                reported_id: input.user_id.clone(),
                reasons: report.reasons.clone(),
                context: report.context.clone(),
                priority: report.priority.clone(),
            },
        )
        .await?;
        tx.commit().await?;

        if let Err(e) = self.auto_hide(&report, input.reason).await {
            tracing::error!(report_id = %report.id, error = %e, "safety: auto-hide check failed");
        }
        Ok(())
    }

    /// Merges the filing into the reporter's open report of the pair (SAF-11) or creates one.
    #[allow(clippy::too_many_arguments)]
    async fn file_or_merge(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        reporter_id: &str,
        input: &ReportUserInput,
        details: &str,
        conv_id: Option<String>,
        low_trust: bool,
        now: DateTime<Utc>,
    ) -> Result<Report, AppError> {
        let repo = self.core.repo();
        let reason = input.reason.as_str().to_owned();
        let open = repo
            .open_report(
                tx.conn(),
                reporter_id,
                &input.user_id,
                now - secs(REPORT_MERGE_WINDOW),
            )
            .await?;
        if let Some(mut open) = open {
            if !open.reasons.contains(&reason) {
                open.reasons.push(reason);
            }
            if !details.is_empty() {
                open.details = Some(details.to_owned());
            }
            if open.conversation_id.is_none() {
                open.conversation_id = conv_id;
            }
            open.priority = priority_of(&open.reasons, &open.priority);
            open.updated_at = now;
            repo.update_report(tx.conn(), &open).await?;
            return Ok(open);
        }
        let reasons = vec![reason];
        let report = Report {
            id: ids::new_string(),
            reporter_id: reporter_id.to_owned(),
            reported_id: input.user_id.clone(),
            priority: priority_of(&reasons, ""),
            reasons,
            details: (!details.is_empty()).then(|| details.to_owned()),
            context: input.context.as_str().to_owned(),
            conversation_id: conv_id,
            status: ReportStatus::Open.as_str().to_owned(),
            is_low_trust: low_trust,
            resolution: None,
            resolved_by_id: None,
            resolved_at: None,
            created_at: now,
            updated_at: now,
        };
        repo.create_report(tx.conn(), &report).await?;
        Ok(report)
    }

    /// The conversation whose messages become evidence: a given id must be shared by the pair;
    /// without one, chat-like contexts use the pair's conversation if any.
    async fn conversation_for(
        &self,
        reporter_id: &str,
        reported_id: &str,
        context: ReportContext,
        given: Option<&str>,
    ) -> Result<Option<String>, AppError> {
        if let Some(given) = given.filter(|g| !g.is_empty()) {
            if !ids::valid(given) {
                return Err(errors::not_found());
            }
            if !self
                .consumers
                .conversations
                .shared(given, reporter_id, reported_id)
                .await?
            {
                return Err(errors::not_found());
            }
            return Ok(Some(given.to_owned()));
        }
        if context == ReportContext::Profile {
            return Ok(None);
        }
        self.consumers
            .conversations
            .of_pair(reporter_id, reported_id)
            .await
    }

    /// SAF-17: banned, or 5+ reports dismissed as not_a_violation in 30 days.
    async fn is_low_trust(&self, reporter_id: &str) -> Result<bool, AppError> {
        if self.consumers.members.status(reporter_id).await?.as_deref()
            == Some(MemberStatus::Banned.as_str())
        {
            return Ok(true);
        }
        let n = self
            .core
            .repo()
            .dismissed_as_not_a_violation(
                self.db.conn(),
                reporter_id,
                self.clock.now() - secs(LOW_TRUST_WINDOW),
            )
            .await?;
        Ok(n >= LOW_TRUST_DISMISSED)
    }
}

/// URGENT once an urgent reason is among the reasons, and it stays.
fn priority_of(reasons: &[String], current: &str) -> String {
    if current == ModerationPriority::Urgent.as_str() {
        return current.to_owned();
    }
    if URGENT_REASONS
        .iter()
        .any(|u| reasons.iter().any(|r| r == u.as_str()))
    {
        return ModerationPriority::Urgent.as_str().to_owned();
    }
    ModerationPriority::Normal.as_str().to_owned()
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: report_user requires a note for OTHER, rejects yourself, merges a repeat report inside 30 days, flags a rate-limited reporter (11th in a day, 429), marks a banned or 5x-dismissed reporter low trust, files report, snapshot, block and events in one transaction"]
    fn report_user_rules() {}
}
