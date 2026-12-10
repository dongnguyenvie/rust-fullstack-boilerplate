//! `adminResetTotp`: `POST /v1/admin/accounts/{id}/reset-totp`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, Path, RequestContext, ValidationFailed, validate_in,
};
use serde::Deserialize;
use utoipa::IntoParams;
use validator::Validate;

use super::schemas::caller;
use super::staff_schemas::AccountBody;
use crate::app::UseCases;

// The path of `adminResetTotp`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct AdminResetTotpPath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

#[utoipa::path(
    post,
    path = "/admin/accounts/{id}/reset-totp",
    operation_id = "adminResetTotp",
    tag = "admin-accounts",
    summary = "Clear the authenticator of an account (lost device)",
    security(("adminBearer" = [])),
    params(AdminResetTotpPath),
    responses((status = 200, description = "OK", body = AccountBody), ValidationFailed)
)]
pub(super) async fn admin_reset_totp(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    AdminAuth(admin): AdminAuth,
    Path(path): Path<AdminResetTotpPath>,
) -> HttpResult<Json<AccountBody>> {
    let caller = caller(&ctx);
    cases
        .require(&admin, &caller, "adminResetTotp", PermissionKey::AdminWrite)
        .await?;
    // A staff member without the permission is refused before the input is judged.
    validate_in("path", &path)?;
    let account = cases
        .admin_reset_totp(&caller, &admin.admin_id, &path.id)
        .await?;
    Ok(Json(account.into()))
}
