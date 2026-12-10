//! `adminResolveReport`: `POST /v1/admin/moderation/reports/{id}/resolve` (MOD-15, MOD-31).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::{ModerationActionType, PermissionKey, ReportDecision};
use rb_kernel_core::validate::Violations;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, Path, RequestContext, ValidationFailed, validate_in,
};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::queue_schemas::{
    DismissReasonChoice, ReportDecisionChoice, ReportItemOutputBody, SanctionInputBody,
};
use super::schemas::meta;
use crate::app::{ResolveReportInput, SanctionInput, UseCases};

// The path of `adminResolveReport`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct AdminResolveReportPath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

// The body of `adminResolveReport`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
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
    #[validate(length(max = 2000))]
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

/// The rules of the body and of the sanction it carries, reported together.
fn check_body(
    body: &AdminResolveReportInputBody,
    sanction: Option<&SanctionInputBody>,
) -> Result<(), AppError> {
    let mut v = Violations::new();
    if let Err(e) = body.validate() {
        v.extend("body", &e);
    }
    if let Some(a) = sanction
        && let Err(e) = a.validate()
    {
        v.extend("body.action", &e);
    }
    v.into_result()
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
    responses((status = 200, description = "OK", body = ReportItemOutputBody), ValidationFailed)
)]
pub(super) async fn admin_resolve_report(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminResolveReportPath>,
    Json(body): Json<AdminResolveReportInputBody>,
) -> HttpResult<Json<ReportItemOutputBody>> {
    cases.require(&admin, PermissionKey::ReportResolve)?;
    let decision: ReportDecision = body.decision.into();
    // Only an ACTION decision carries a sanction: any other ignores `action`, its rules too.
    let sanction = body
        .action
        .as_ref()
        .filter(|_| decision == ReportDecision::Action);
    if let Some(a) = sanction {
        cases.require(&admin, sanction_permission(a.kind()))?;
    }
    validate_in("path", &path)?;
    check_body(&body, sanction)?;
    let action = sanction.map(|a| SanctionInput {
        kind: a.kind(),
        reason: a.reason.clone(),
        days: a.days,
    });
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
    use serde_json::{Value, json};

    use crate::app::testing::{Harness, new_id};
    use crate::http::testcall::{admin, on, staff};

    const NOTE: &str = "a long enough note";

    fn code(v: &Value) -> Option<&str> {
        v["code"].as_str()
    }

    #[tokio::test]
    async fn admin_resolve_report_http() {
        let Some(h) = Harness::with_db() else { return };
        let (adm, adm_id) = admin(&h, "admin", "admin@example.test");
        let (moderator, _) = admin(&h, "moderator", "mod@example.test");
        let reporter = h.user();
        let target = h.user();
        let r = h.report(&reporter, &target, "OPEN", 5);
        let path = format!("/v1/admin/moderation/reports/{}/resolve", r.id);
        let dismiss =
            json!({ "decision": "DISMISS", "dismissReason": "NOT_A_VIOLATION", "note": NOTE });
        let ban = json!({ "decision": "ACTION", "note": NOTE, "action": { "type": "BAN", "reason": "SPAM" } });

        let (st, _) = on(&h, "POST", &path, None, Some(dismiss.clone())).await;
        assert_eq!(st, 401);
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&staff("nobody")),
            Some(dismiss.clone()),
        )
        .await;
        assert_eq!((st, code(&v)), (403, Some("PERMISSION_REQUIRED")));
        // The sanction's own permission: a moderator cannot ban.
        let (st, v) = on(&h, "POST", &path, Some(&moderator), Some(ban.clone())).await;
        assert_eq!((st, code(&v)), (403, Some("PERMISSION_REQUIRED")));
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&moderator),
            Some(json!({ "decision": "ACTION", "note": NOTE })),
        )
        .await;
        assert_eq!((st, code(&v)), (400, Some("ACTION_REQUIRED")));
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&moderator),
            Some(json!({ "decision": "DISMISS", "note": "short" })),
        )
        .await;
        assert_eq!((st, code(&v)), (400, Some("NOTE_REQUIRED")));
        for bad in [
            json!({ "decision": "MAYBE", "note": NOTE }),
            json!({ "decision": "DISMISS", "dismissReason": "BOGUS", "note": NOTE }),
            json!({ "decision": "ACTION", "note": NOTE, "action": { "type": "BAN", "reason": "x".repeat(65) } }),
        ] {
            let (st, v) = on(&h, "POST", &path, Some(&adm), Some(bad)).await;
            assert_eq!((st, code(&v)), (422, Some("VALIDATION_FAILED")));
        }

        let (st, v) = on(&h, "POST", &path, Some(&adm), Some(ban)).await;
        assert_eq!(st, 200, "{v}");
        assert_eq!(
            (
                v["report"]["status"].as_str(),
                v["report"]["resolution"].as_str()
            ),
            (Some("ACTIONED"), Some("BAN"))
        );
        assert_eq!(v["report"]["resolvedBy"], adm_id);
        assert_eq!(h.status_of(&target), "BANNED");
        let (st, v) = on(&h, "POST", &path, Some(&adm), Some(dismiss.clone())).await;
        assert_eq!((st, code(&v)), (409, Some("ALREADY_RESOLVED")));

        let other = h.report(&reporter, &h.user(), "OPEN", 4);
        let (st, v) = on(
            &h,
            "POST",
            &format!("/v1/admin/moderation/reports/{}/resolve", other.id),
            Some(&moderator),
            Some(dismiss.clone()),
        )
        .await;
        assert_eq!(st, 200, "{v}");
        assert_eq!(
            (
                v["report"]["status"].as_str(),
                v["report"]["resolution"].as_str()
            ),
            (Some("DISMISSED"), Some("NOT_A_VIOLATION"))
        );
        let (st, v) = on(
            &h,
            "POST",
            "/v1/admin/moderation/reports/not-a-uuid/resolve",
            Some(&adm),
            Some(dismiss.clone()),
        )
        .await;
        assert_eq!((st, code(&v)), (422, Some("VALIDATION_FAILED")));
        let (st, v) = on(
            &h,
            "POST",
            &format!("/v1/admin/moderation/reports/{}/resolve", new_id()),
            Some(&adm),
            Some(dismiss),
        )
        .await;
        assert_eq!((st, code(&v)), (404, Some("NOT_FOUND")));
    }
}
