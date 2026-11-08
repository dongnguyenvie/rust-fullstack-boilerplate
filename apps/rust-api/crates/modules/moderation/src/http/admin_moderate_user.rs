//! `adminModerateUser`: `POST /v1/admin/moderation/users/{userId}/actions` (MOD-16..22, MOD-34).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::{ModerationActionType, PermissionKey};
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use super::schemas::{ActionOutputBody, ActionTypeChoice, invalid, meta};
use crate::app::{ModerateUserInput, UseCases};

// The path of `adminModerateUser`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminModerateUserPath {
    #[serde(rename = "userId")]
    #[param(format = Uuid)]
    user_id: String,
}

// The body of `adminModerateUser`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = ModerateUserInputBody)]
#[serde(deny_unknown_fields)]
pub struct AdminModerateUserInputBody {
    #[schema(inline)]
    r#type: ActionTypeChoice,
    /// Reason key (MOD-16)
    #[schema(max_length = 64)]
    reason: String,
    /// At least 10 characters, internal (MOD-16)
    #[schema(max_length = 2000)]
    note: String,
    /// Suspension length, 1 to 90 days
    #[serde(default)]
    #[schema(format = Int64, nullable = false)]
    days: Option<i64>,
}

#[utoipa::path(
    post,
    path = "/admin/moderation/users/{userId}/actions",
    operation_id = "adminModerateUser",
    tag = "admin-moderation",
    summary = "Warn, suspend, ban, or restore; the permission depends on the type (MOD-34)",
    params(AdminModerateUserPath),
    request_body = AdminModerateUserInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ActionOutputBody))
)]
pub(super) async fn admin_moderate_user(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminModerateUserPath>,
    Json(body): Json<AdminModerateUserInputBody>,
) -> HttpResult<Json<ActionOutputBody>> {
    let kind: ModerationActionType = body.r#type.into();
    cases.require(
        &admin,
        match kind {
            ModerationActionType::Warn => PermissionKey::UserWarn,
            ModerationActionType::Suspend => PermissionKey::UserSuspend,
            ModerationActionType::Ban => PermissionKey::UserBan,
            ModerationActionType::Restore => PermissionKey::UserRestore,
        },
    )?;
    if !ids::valid(&path.user_id) {
        return Err(invalid("path.userId", "expected string to be RFC 9562 UUID").into());
    }
    if body.reason.chars().count() > 64 {
        return Err(invalid("body.reason", "expected length <= 64").into());
    }
    if body.note.chars().count() > 2000 {
        return Err(invalid("body.note", "expected length <= 2000").into());
    }
    let action = cases
        .admin_moderate_user(
            &admin.admin_id,
            &path.user_id,
            ModerateUserInput {
                kind,
                reason: body.reason,
                note: body.note,
                days: body.days,
            },
            &meta(&ctx),
        )
        .await?;
    Ok(Json(ActionOutputBody {
        action: action.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/users/{userId}/actions answers its contract and the problem codes"]
    fn admin_moderate_user_http() {}
}
