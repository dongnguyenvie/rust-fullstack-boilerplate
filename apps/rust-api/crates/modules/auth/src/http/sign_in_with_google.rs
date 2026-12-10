//! `signInWithGoogle`: `POST /v1/auth/google`, public and rate limited per hashed client address
//! (10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentInput, DeviceInput, SessionOutputBody, rate_limited, sign_in_context};
use crate::app::UseCases;

// A Google id token.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SignInWithGoogleInput {
    id_token: String,
    #[schema(nullable = false)]
    #[validate(nested)]
    consent: Option<ConsentInput>,
    #[validate(nested)]
    device: DeviceInput,
}

#[utoipa::path(
    post,
    path = "/auth/google",
    operation_id = "signInWithGoogle",
    tag = "auth",
    summary = "Sign in with Google",
    request_body = SignInWithGoogleInput,
    responses((status = 200, description = "OK", body = SessionOutputBody), ValidationFailed)
)]
pub(super) async fn sign_in_with_google(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<SignInWithGoogleInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("signInWithGoogle", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let sc = sign_in_context(body.consent, body.device, &ctx);
    match cases.sign_in_with_google(&body.id_token, &sc).await {
        Ok(out) => Json(SessionOutputBody::from(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
