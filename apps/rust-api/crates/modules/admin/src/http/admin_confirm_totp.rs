//! `adminConfirmTotp`: `POST /v1/admin/auth/totp/confirm`, public, 10 per minute per IP. `CodeBody`
//! is declared here and shared with `adminVerifyTotp`.

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{SessionBody, caller, limited, respond};
use crate::app::{AdminConfirmTotpInput, RateKey, UseCases};

// The challenge and an authenticator code.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CodeBody {
    /// From signIn
    #[schema(min_length = 1)]
    #[validate(length(min = 1))]
    pub(super) challenge_id: String,
    /// Authenticator code, or a recovery code
    #[schema(min_length = 6, max_length = 16)]
    #[validate(length(min = 6, max = 16))]
    pub(super) code: String,
}

#[utoipa::path(
    post,
    path = "/admin/auth/totp/confirm",
    operation_id = "adminConfirmTotp",
    tag = "admin-auth",
    summary = "First sign-in: confirms the authenticator",
    description = "Returns the session and the recovery codes (shown once).",
    request_body = CodeBody,
    responses((status = 200, description = "OK", body = SessionBody), ValidationFailed)
)]
pub(super) async fn admin_confirm_totp(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<CodeBody>,
) -> Response {
    if let Some(res) = limited(&cases, RateKey::TotpConfirm, &ctx).await {
        return res;
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let input = AdminConfirmTotpInput {
        challenge_id: body.challenge_id,
        code: body.code,
    };
    let out = cases.admin_confirm_totp(&caller(&ctx), input).await;
    respond(out.map(SessionBody::from))
}
