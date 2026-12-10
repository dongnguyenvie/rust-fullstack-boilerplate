//! `adminDisableAccount`: `POST /v1/admin/accounts/{id}/disable`.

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

// The path of `adminDisableAccount`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct AdminDisableAccountPath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

#[utoipa::path(
    post,
    path = "/admin/accounts/{id}/disable",
    operation_id = "adminDisableAccount",
    tag = "admin-accounts",
    summary = "Disable an account and end its sessions",
    security(("adminBearer" = [])),
    params(AdminDisableAccountPath),
    responses((status = 200, description = "OK", body = AccountBody), ValidationFailed)
)]
pub(super) async fn admin_disable_account(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    AdminAuth(admin): AdminAuth,
    Path(path): Path<AdminDisableAccountPath>,
) -> HttpResult<Json<AccountBody>> {
    let caller = caller(&ctx);
    cases
        .require(
            &admin,
            &caller,
            "adminDisableAccount",
            PermissionKey::AdminWrite,
        )
        .await?;
    // A staff member without the permission is refused before the input is judged.
    validate_in("path", &path)?;
    let account = cases
        .admin_disable_account(&caller, &admin.admin_id, &path.id)
        .await?;
    Ok(Json(account.into()))
}
