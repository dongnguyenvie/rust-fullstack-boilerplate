//! `adminResolveReport`: `POST /v1/admin/moderation/reports/{id}/resolve` (MOD-15, MOD-31).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::{ModerationActionType, PermissionKey, ReportDecision};
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use super::queue_schemas::{
    DismissReasonChoice, ReportDecisionChoice, ReportItemOutputBody, SanctionInputBody,
};
use super::schemas::{invalid, meta};
use crate::app::{ResolveReportInput, SanctionInput, UseCases};

// The path of `adminResolveReport`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminResolveReportPath {
    #[param(format = Uuid)]
    id: String,
}

// The body of `adminResolveReport`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = ResolveReportInputBody)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AdminResolveReportInputBody {
    #[schema(inline)]
    decision: ReportDecisionChoice,
    #[serde(default)]
    #[schema(inline, nullable = false)]
    dismiss_reason: Option<DismissReasonChoice>,
    /// At least 10 characters, internal (MOD-16)
    #[schema(max_length = 2000)]
    note: String,
    #[serde(default)]
    #[schema(nullable = false)]
    action: Option<SanctionInputBody>,
}

fn sanction_permission(kind: ModerationActionType) -> PermissionKey {
    match kind {
        ModerationActionType::Warn => PermissionKey::UserWarn,
        ModerationActionType::Suspend => PermissionKey::UserSuspend,
        ModerationActionType::Ban => PermissionKey::UserBan,
        ModerationActionType::Restore => PermissionKey::UserRestore,
    }
}

#[utoipa::path(
    post,
    path = "/admin/moderation/reports/{id}/resolve",
    operation_id = "adminResolveReport",
    tag = "admin-moderation",
    summary = "Dismisses a report, or takes a sanction and closes every open report on the target (MOD-15, MOD-31)",
    params(AdminResolveReportPath),
    request_body = AdminResolveReportInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ReportItemOutputBody))
)]
pub(super) async fn admin_resolve_report(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminResolveReportPath>,
    Json(body): Json<AdminResolveReportInputBody>,
) -> HttpResult<Json<ReportItemOutputBody>> {
    cases.require(&admin, PermissionKey::ReportResolve)?;
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    if body.note.chars().count() > 2000 {
        return Err(invalid("body.note", "expected length <= 2000").into());
    }
    let decision: ReportDecision = body.decision.into();
    let mut action = None;
    if decision == ReportDecision::Action
        && let Some(a) = body.action
    {
        if a.reason.chars().count() > 64 {
            return Err(invalid("body.action.reason", "expected length <= 64").into());
        }
        cases.require(&admin, sanction_permission(a.kind()))?;
        action = Some(SanctionInput {
            kind: a.kind(),
            reason: a.reason,
            days: a.days,
        });
    }
    let item = cases
        .admin_resolve_report(
            &admin.admin_id,
            ResolveReportInput {
                report_id: path.id,
                decision,
                dismiss_reason: body.dismiss_reason.map(|r| r.as_str().to_owned()),
                note: body.note,
                action,
            },
            &meta(&ctx),
        )
        .await?;
    Ok(Json(ReportItemOutputBody {
        report: item.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/reports/{id}/resolve answers its contract and the problem codes"]
    fn admin_resolve_report_http() {}
}
