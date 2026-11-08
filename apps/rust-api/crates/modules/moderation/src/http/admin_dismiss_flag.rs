//! `adminDismissFlag`: `POST /v1/admin/moderation/flags/{id}/dismiss` (MOD-39).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::IntoParams;

use super::queue_schemas::FlagOutputBody;
use super::schemas::{invalid, meta};
use crate::app::UseCases;

// The path of `adminDismissFlag`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminDismissFlagPath {
    #[param(format = Uuid)]
    id: String,
}

#[utoipa::path(
    post,
    path = "/admin/moderation/flags/{id}/dismiss",
    operation_id = "adminDismissFlag",
    tag = "admin-moderation",
    summary = "Closes one open flag; dismissing AUTO_HIDDEN lifts the hide (MOD-39)",
    params(AdminDismissFlagPath),
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = FlagOutputBody))
)]
pub(super) async fn admin_dismiss_flag(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminDismissFlagPath>,
) -> HttpResult<Json<FlagOutputBody>> {
    cases.require(&admin, PermissionKey::FlagReview)?;
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    let flag = cases
        .admin_dismiss_flag(&admin.admin_id, &path.id, &meta(&ctx))
        .await?;
    Ok(Json(FlagOutputBody { flag: flag.into() }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/flags/{id}/dismiss answers its contract and the problem codes"]
    fn admin_dismiss_flag_http() {}
}
