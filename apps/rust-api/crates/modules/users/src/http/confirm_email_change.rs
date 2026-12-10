//! `confirmEmailChange`: `POST /v1/me/email-change/confirm`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, Valid, ValidationFailed};
use serde::Serialize;
use utoipa::ToSchema;

use super::schemas::{ConfirmCodeInput, ConsentedMember};
use crate::app::UseCases;

// The new email.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct ConfirmEmailChangeOutputBody {
    email: String,
}

#[utoipa::path(
    post,
    path = "/me/email-change/confirm",
    operation_id = "confirmEmailChange",
    tag = "users",
    summary = "Confirm the new email",
    security(("memberBearer" = [])),
    request_body = ConfirmCodeInput,
    responses((status = 200, description = "OK", body = ConfirmEmailChangeOutputBody), ValidationFailed)
)]
pub(super) async fn confirm_email_change(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    Valid(Json(body)): Valid<Json<ConfirmCodeInput>>,
) -> HttpResult<Json<ConfirmEmailChangeOutputBody>> {
    let email = cases
        .confirm_email_change(&member.user_id, &body.code)
        .await?;
    Ok(Json(ConfirmEmailChangeOutputBody { email }))
}
