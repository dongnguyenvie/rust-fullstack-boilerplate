//! `adminSetAccountRole`: `PUT /v1/admin/accounts/{id}/role`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, Path, RequestContext, ValidationFailed, validate_in,
};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::schemas::caller;
use super::staff_schemas::{AccountBody, RoleChoice};
use crate::app::UseCases;

// The path of `adminSetAccountRole`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct AdminSetAccountRolePath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

// The body of `adminSetAccountRole`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct SetRoleBody {
    #[schema(inline)]
    role: RoleChoice,
}

#[utoipa::path(
    put,
    path = "/admin/accounts/{id}/role",
    operation_id = "adminSetAccountRole",
    tag = "admin-accounts",
    summary = "Change the role of an account",
    security(("adminBearer" = [])),
    params(AdminSetAccountRolePath),
    request_body = SetRoleBody,
    responses((status = 200, description = "OK", body = AccountBody), ValidationFailed)
)]
pub(super) async fn admin_set_account_role(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    AdminAuth(admin): AdminAuth,
    Path(path): Path<AdminSetAccountRolePath>,
    Json(body): Json<SetRoleBody>,
) -> HttpResult<Json<AccountBody>> {
    let caller = caller(&ctx);
    cases
        .require(
            &admin,
            &caller,
            "adminSetAccountRole",
            PermissionKey::AdminWrite,
        )
        .await?;
    // A staff member without the permission is refused before the input is judged.
    validate_in("path", &path)?;
    let account = cases
        .admin_set_account_role(&caller, &admin.admin_id, &path.id, body.role.into())
        .await?;
    Ok(Json(account.into()))
}
