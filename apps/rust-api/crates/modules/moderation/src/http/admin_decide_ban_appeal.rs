//! `adminDecideBanAppeal`: `POST /v1/admin/moderation/appeals/{id}/decide` (MOD-85..88).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use super::schemas::{AppealOutputBody, invalid, meta};
use crate::app::UseCases;

// The path of `adminDecideBanAppeal`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminDecideBanAppealPath {
    #[param(format = Uuid)]
    id: String,
}

// The decision.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
#[schema(as = AppealDecision)]
pub enum DecisionChoice {
    #[serde(rename = "UPHOLD")]
    Uphold,
    #[serde(rename = "OVERTURN")]
    Overturn,
}

// The body of `adminDecideBanAppeal`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = DecideBanAppealInput)]
#[serde(deny_unknown_fields)]
pub struct AdminDecideBanAppealInputBody {
    decision: DecisionChoice,
    /// At least 10 characters, internal
    #[schema(max_length = 2000)]
    note: String,
}

#[utoipa::path(
    post,
    path = "/admin/moderation/appeals/{id}/decide",
    operation_id = "adminDecideBanAppeal",
    tag = "admin-moderation",
    summary = "Uphold or overturn an appeal; overturning restores the member (MOD-85)",
    params(AdminDecideBanAppealPath),
    request_body = AdminDecideBanAppealInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = AppealOutputBody))
)]
pub(super) async fn admin_decide_ban_appeal(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminDecideBanAppealPath>,
    Json(body): Json<AdminDecideBanAppealInputBody>,
) -> HttpResult<Json<AppealOutputBody>> {
    cases.require(&admin, PermissionKey::ReportResolve)?;
    let overturn = matches!(body.decision, DecisionChoice::Overturn);
    if overturn {
        cases.require(&admin, PermissionKey::UserRestore)?;
    }
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    if body.note.chars().count() > 2000 {
        return Err(invalid("body.note", "expected length <= 2000").into());
    }
    let item = cases
        .admin_decide_ban_appeal(&admin.admin_id, &path.id, overturn, &body.note, &meta(&ctx))
        .await?;
    Ok(Json(AppealOutputBody {
        appeal: item.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/appeals/{id}/decide answers its contract and the problem codes"]
    fn admin_decide_ban_appeal_http() {}
}
