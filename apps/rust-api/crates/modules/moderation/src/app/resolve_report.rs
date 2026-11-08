//! `adminResolveReport` (Go `biz/resolve_report.go`, MOD-15, MOD-31): dismisses one report, or applies a
//! sanction and closes every open report on the target in the same transaction. Refused while
//! another moderator holds the report (MOD-12).

use rb_kernel_core::enums::{ModerationActionType, ReportDecision};
use rb_kernel_core::{AppError, codes};
use rb_kernel_db::Tx;
use serde_json::json;

use super::act::ReportClose;
use super::audit::Entry;
use super::reports::{AUDIT_REPORT_RESOLVE, ENTITY_REPORT, is_open};
use super::{ActInput, Meta, ReportItem, UseCases};
use crate::domain::{Action, ITEM_REPORT, NOTE_MIN, ReportRow};

/// The sanction of an ACTION decision.
#[derive(Debug, Clone)]
pub struct SanctionInput {
    pub kind: ModerationActionType,
    pub reason: String,
    pub days: Option<i64>,
}

/// Closes a report (MOD-15, MOD-31).
#[derive(Debug, Clone)]
pub struct ResolveReportInput {
    pub report_id: String,
    pub decision: ReportDecision,
    /// Empty means `NO_ACTION`.
    pub dismiss_reason: Option<String>,
    pub note: String,
    pub action: Option<SanctionInput>,
}

impl UseCases {
    /// Resolves the report and returns it as the queue shows it.
    pub async fn admin_resolve_report(
        &self,
        actor_id: &str,
        input: ResolveReportInput,
        meta: &Meta,
    ) -> Result<ReportItem, AppError> {
        let reports = &self.consumers.reports;
        let r = reports
            .report(self.db.conn(), &input.report_id)
            .await?
            .ok_or_else(|| AppError::not_found(""))?;
        if !is_open(&r.status) {
            return Err(AppError::conflict(codes::ALREADY_RESOLVED, ""));
        }
        let note = input.note.trim().to_owned();
        if note.chars().count() < NOTE_MIN {
            return Err(AppError::bad_request(codes::NOTE_REQUIRED, ""));
        }
        self.assert_free(
            self.db.conn(),
            actor_id,
            ITEM_REPORT,
            std::slice::from_ref(&r.id),
        )
        .await?;
        if input.decision == ReportDecision::Dismiss {
            self.dismiss_report(actor_id, &r, input.dismiss_reason.as_deref(), &note, meta)
                .await?;
        } else {
            self.sanction_report(actor_id, &r, input.action, &note, meta)
                .await?;
        }
        let updated = reports
            .report(self.db.conn(), &r.id)
            .await?
            .ok_or_else(|| AppError::not_found(""))?;
        Ok(self.report_items(&[updated]).await?.remove(0))
    }

    /// Closes the one report; the target's auto-hide lifts when no open report is left.
    async fn dismiss_report(
        &self,
        actor_id: &str,
        r: &ReportRow,
        reason: Option<&str>,
        note: &str,
        meta: &Meta,
    ) -> Result<(), AppError> {
        let resolution = reason.filter(|s| !s.is_empty()).unwrap_or("NO_ACTION");
        let mut tx = self.db.begin().await?;
        let res = async {
            let closed = self
                .consumers
                .reports
                .close_report(
                    tx.conn(),
                    &r.id,
                    "DISMISSED",
                    resolution,
                    actor_id,
                    self.clock.now(),
                )
                .await?;
            if !closed {
                return Err(AppError::conflict(codes::ALREADY_RESOLVED, ""));
            }
            self.repo
                .drop_claims(tx.conn(), ITEM_REPORT, std::slice::from_ref(&r.id))
                .await?;
            Ok(())
        }
        .await;
        match res {
            Ok(()) => tx.commit().await?,
            Err(e) => {
                let _ = tx.rollback().await;
                return Err(e);
            }
        }
        self.record_quietly(
            meta,
            Entry {
                actor_id: Some(actor_id),
                action: AUDIT_REPORT_RESOLVE,
                entity: ENTITY_REPORT,
                entity_id: r.id.clone(),
                target_user_id: Some(&r.reported_id),
                before: Some(json!({ "status": r.status })),
                after: Some(json!({
                    "status": "DISMISSED",
                    "resolution": resolution,
                    "note": note,
                    "reportedId": r.reported_id,
                })),
            },
        )
        .await;
        if let Ok(0) = self
            .consumers
            .reports
            .count_open_reports(self.db.conn(), &r.reported_id)
            .await
        {
            self.lift_auto_hide(&r.reported_id, "DISMISS").await;
        }
        Ok(())
    }

    /// Takes the action and closes every open report on the target with it (MOD-17).
    async fn sanction_report(
        &self,
        actor_id: &str,
        r: &ReportRow,
        action: Option<SanctionInput>,
        note: &str,
        meta: &Meta,
    ) -> Result<(), AppError> {
        let a = action.ok_or_else(|| AppError::bad_request(codes::ACTION_REQUIRED, ""))?;
        let input = ActInput {
            user_id: r.reported_id.clone(),
            kind: a.kind,
            reason: a.reason,
            note: note.to_owned(),
            days: a.days,
            actor_id: Some(actor_id.to_owned()),
            report_id: Some(r.id.clone()),
        };
        let close = ReportClose {
            report_id: r.id.clone(),
            reported_id: r.reported_id.clone(),
            actor_id: actor_id.to_owned(),
        };
        let (taken, closed) = self.act_closing(input, meta, None, Some(&close)).await?;
        self.record_quietly(
            meta,
            Entry {
                actor_id: Some(actor_id),
                action: AUDIT_REPORT_RESOLVE,
                entity: ENTITY_REPORT,
                entity_id: r.id.clone(),
                target_user_id: Some(&r.reported_id),
                before: Some(json!({ "status": r.status })),
                after: Some(json!({
                    "status": "ACTIONED",
                    "resolution": taken.r#type,
                    "actionId": taken.id,
                    "note": note,
                    "reportedId": r.reported_id,
                    "closedReportIds": closed,
                })),
            },
        )
        .await;
        Ok(())
    }

    /// Closes every open report on the target with the action and drops their claims, inside the
    /// decision's transaction; the report being resolved must still be open (MOD-17).
    pub(super) async fn close_report_set(
        &self,
        tx: &mut Tx<'_>,
        r: &ReportClose,
        action: &Action,
    ) -> Result<Vec<String>, AppError> {
        let open = self
            .consumers
            .reports
            .open_reports_of_target(tx.conn(), &r.reported_id)
            .await?;
        let ids: Vec<String> = open.iter().map(|o| o.id.clone()).collect();
        if !ids.contains(&r.report_id) {
            return Err(AppError::conflict(codes::ALREADY_RESOLVED, ""));
        }
        self.consumers
            .reports
            .close_reports(
                tx.conn(),
                &ids,
                "ACTIONED",
                &action.r#type,
                &r.actor_id,
                self.clock.now(),
            )
            .await?;
        self.repo.drop_claims(tx.conn(), ITEM_REPORT, &ids).await?;
        Ok(ids)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: dismiss lifts auto-hide when none open, sanction closes every open report, 404, ALREADY_RESOLVED, NOTE_REQUIRED, ACTION_REQUIRED, CLAIMED, report.resolve audit row"]
    fn admin_resolve_report_rules() {}
}
