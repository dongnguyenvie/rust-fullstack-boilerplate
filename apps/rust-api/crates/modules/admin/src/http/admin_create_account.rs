//! `adminCreateAccount`: `POST /v1/admin/accounts`.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, RequestContext, ValidationFailed, validate_in};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{caller, staff_email};
use super::staff_schemas::{AccountBody, RoleChoice};
use crate::app::UseCases;

// The body of `adminCreateAccount`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct CreateAccountBody {
    #[schema(format = "email", max_length = 254)]
    #[validate(length(max = 254), custom(function = "staff_email"))]
    email: String,
    #[schema(inline)]
    role: RoleChoice,
}

// The response of `adminCreateAccount`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Invitation {
    account: AccountBody,
    /// Shown once to the inviting admin; also mailed to the invitee
    temporary_password: String,
    invite_email_queued: bool,
}

#[utoipa::path(
    post,
    path = "/admin/accounts",
    operation_id = "adminCreateAccount",
    tag = "admin-accounts",
    summary = "Invite a staff member with a temporary password",
    security(("adminBearer" = [])),
    request_body = CreateAccountBody,
    responses((status = 201, description = "Created", body = Invitation), ValidationFailed)
)]
pub(super) async fn admin_create_account(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    AdminAuth(admin): AdminAuth,
    Json(body): Json<CreateAccountBody>,
) -> HttpResult<(StatusCode, Json<Invitation>)> {
    let caller = caller(&ctx);
    cases
        .require(
            &admin,
            &caller,
            "adminCreateAccount",
            PermissionKey::AdminWrite,
        )
        .await?;
    // A staff member without the permission is refused before the input is judged.
    validate_in("body", &body)?;
    let out = cases
        .admin_create_account(&caller, &admin.admin_id, &body.email, body.role.into())
        .await?;
    Ok((
        StatusCode::CREATED,
        Json(Invitation {
            account: out.account.into(),
            temporary_password: out.temporary_password,
            invite_email_queued: out.invite_email_queued,
        }),
    ))
}
