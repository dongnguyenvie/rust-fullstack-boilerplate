//! `verifyEmailOtp`: `POST /v1/auth/email-otp/verify`, public and rate limited per hashed client
//! address (10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};

use super::schemas::{SessionOutputBody, VerifyOtpInput, rate_limited};
use crate::app::UseCases;

#[utoipa::path(
    post,
    path = "/auth/email-otp/verify",
    operation_id = "verifyEmailOtp",
    tag = "auth",
    summary = "Sign in with an email code",
    request_body = VerifyOtpInput,
    responses((status = 200, description = "OK", body = SessionOutputBody), ValidationFailed)
)]
pub(super) async fn verify_email_otp(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<VerifyOtpInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("verifyEmailOtp", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let (id, code, sc) = body.into_parts(&ctx);
    match cases.verify_email_otp(&id, &code, &sc).await {
        Ok(out) => Json(SessionOutputBody::from(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
