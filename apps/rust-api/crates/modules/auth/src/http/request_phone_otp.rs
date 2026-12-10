//! `requestPhoneOtp`: `POST /v1/auth/phone-otp`, public and rate limited per hashed client address
//! (10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{OtpChallenge, OtpLocale, client_meta, rate_limited};
use crate::app::UseCases;

// Texts a sign-in code to the number.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct RequestPhoneOtpInput {
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    phone: String,
    #[schema(min_length = 2, max_length = 2, nullable = false)]
    #[validate(length(equal = 2))]
    country: Option<String>,
    #[serde(default)]
    #[schema(inline)]
    locale: OtpLocale,
}

// The response of `requestPhoneOtp`: the challenge and the number in E.164.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct RequestPhoneOtpOutputBody {
    challenge: OtpChallenge,
    phone: String,
}

#[utoipa::path(
    post,
    path = "/auth/phone-otp",
    operation_id = "requestPhoneOtp",
    tag = "auth",
    summary = "Text a sign-in code",
    request_body = RequestPhoneOtpInput,
    responses((status = 200, description = "OK", body = RequestPhoneOtpOutputBody), ValidationFailed)
)]
pub(super) async fn request_phone_otp(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<RequestPhoneOtpInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("requestPhoneOtp", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let ip = client_meta(&ctx).ip;
    let country = body.country.unwrap_or_default();
    let phone = match cases.parse_phone(&body.phone, &country) {
        Ok(p) => p,
        Err(e) => return HttpError(e).into_response(),
    };
    match cases
        .request_phone_otp(&phone, body.locale.into(), &ip)
        .await
    {
        Ok(challenge) => Json(RequestPhoneOtpOutputBody {
            challenge: challenge.into(),
            phone: phone.e164,
        })
        .into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
