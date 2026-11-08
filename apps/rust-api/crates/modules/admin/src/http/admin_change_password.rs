//! `adminChangePassword`: `POST /v1/admin/auth/change-password`, also while the password must
//! change (Go `h.changePassword`).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, RequestContext};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{OkBody, SignedIn, caller, check_len};
use crate::app::{AdminChangePasswordInput, UseCases};

// The current and the new password.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ChangePasswordBody {
    #[schema(min_length = 1, max_length = 256)]
    current_password: String,
    #[schema(min_length = 12, max_length = 256)]
    new_password: String,
}

#[utoipa::path(
    post,
    path = "/admin/auth/change-password",
    operation_id = "adminChangePassword",
    tag = "admin-auth",
    summary = "Change the password; ends every other session",
    security(("adminBearer" = [])),
    request_body = ChangePasswordBody,
    responses((status = 200, description = "OK", body = OkBody))
)]
pub(super) async fn admin_change_password(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    SignedIn(me): SignedIn,
    Json(body): Json<ChangePasswordBody>,
) -> HttpResult<Json<OkBody>> {
    check_len("body.currentPassword", &body.current_password, 1, Some(256))?;
    check_len("body.newPassword", &body.new_password, 12, Some(256))?;
    let input = AdminChangePasswordInput {
        current_password: body.current_password,
        new_password: body.new_password,
    };
    cases
        .admin_change_password(&caller(&ctx), &me, input)
        .await?;
    Ok(Json(OkBody::yes()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: http: POST /v1/admin/auth/change-password stores the hash, clears mustChangePassword, revokes the other sessions; 401 on a wrong current password; 422 under 12 characters"]
    fn admin_change_password_http() {}
}
