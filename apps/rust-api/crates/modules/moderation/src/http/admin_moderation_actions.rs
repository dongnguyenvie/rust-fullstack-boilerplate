//! `adminModerationActions`: `GET /v1/admin/moderation/users/{userId}/actions` (MOD-20).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path};
use serde::Deserialize;
use utoipa::IntoParams;

use super::schemas::{ActionsOutputBody, invalid};
use crate::app::UseCases;

// The path of `adminModerationActions`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminModerationActionsPath {
    #[serde(rename = "userId")]
    #[param(format = Uuid)]
    user_id: String,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/users/{userId}/actions",
    operation_id = "adminModerationActions",
    tag = "admin-moderation",
    summary = "A member's action history, newest first",
    params(AdminModerationActionsPath),
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ActionsOutputBody))
)]
pub(super) async fn admin_moderation_actions(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Path(path): Path<AdminModerationActionsPath>,
) -> HttpResult<Json<ActionsOutputBody>> {
    cases.require(&admin, PermissionKey::UserRead)?;
    if !ids::valid(&path.user_id) {
        return Err(invalid("path.userId", "expected string to be RFC 9562 UUID").into());
    }
    let rows = cases.admin_moderation_actions(&path.user_id).await?;
    Ok(Json(ActionsOutputBody {
        actions: rows.into_iter().map(Into::into).collect(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/moderation/users/{userId}/actions answers its contract and the problem codes"]
    fn admin_moderation_actions_http() {}
}
