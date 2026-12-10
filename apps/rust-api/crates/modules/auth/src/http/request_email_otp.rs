//! `requestEmailOtp`: `POST /v1/auth/email-otp`, public and rate limited per hashed client address
//! (10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{OtpLocale, RequestOtpOutputBody, client_meta, rate_limited};
use crate::app::UseCases;

// Mails a sign-in code to the address.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct RequestEmailOtpInput {
    #[schema(max_length = 320)]
    #[validate(length(max = 320))]
    email: String,
    #[serde(default)]
    #[schema(inline)]
    locale: OtpLocale,
}

#[utoipa::path(
    post,
    path = "/auth/email-otp",
    operation_id = "requestEmailOtp",
    tag = "auth",
    summary = "Email a sign-in code",
    request_body = RequestEmailOtpInput,
    responses((status = 200, description = "OK", body = RequestOtpOutputBody), ValidationFailed)
)]
pub(super) async fn request_email_otp(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<RequestEmailOtpInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("requestEmailOtp", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let ip = client_meta(&ctx).ip;
    match cases
        .request_email_otp(&body.email, body.locale.into(), &ip)
        .await
    {
        Ok(c) => Json(RequestOtpOutputBody {
            challenge: c.into(),
        })
        .into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
