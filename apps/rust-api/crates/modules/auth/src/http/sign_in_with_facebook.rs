//! `signInWithFacebook`: `POST /v1/auth/facebook`, public and rate limited per hashed client
//! address (10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_core::enums::FacebookTokenKind;
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentInput, DeviceInput, SessionOutputBody, rate_limited, sign_in_context};
use crate::app::UseCases;

// The kind of a Facebook token (ACC-170).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema)]
pub enum FacebookTokenKindInput {
    #[serde(rename = "ACCESS_TOKEN")]
    AccessToken,
    #[serde(rename = "LIMITED_LOGIN")]
    LimitedLogin,
}

impl From<FacebookTokenKindInput> for FacebookTokenKind {
    fn from(k: FacebookTokenKindInput) -> Self {
        match k {
            FacebookTokenKindInput::AccessToken => Self::AccessToken,
            FacebookTokenKindInput::LimitedLogin => Self::LimitedLogin,
        }
    }
}

// A Graph access token (Android, web) or a Limited Login OIDC token (iOS, with the raw nonce passed
// to the login call).
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SignInWithFacebookInput {
    #[schema(max_length = 4096)]
    #[validate(length(max = 4096))]
    token: String,
    #[schema(inline)]
    kind: FacebookTokenKindInput,
    #[schema(max_length = 128, nullable = false)]
    #[validate(length(max = 128))]
    nonce: Option<String>,
    #[schema(nullable = false)]
    #[validate(nested)]
    consent: Option<ConsentInput>,
    #[validate(nested)]
    device: DeviceInput,
}

#[utoipa::path(
    post,
    path = "/auth/facebook",
    operation_id = "signInWithFacebook",
    tag = "auth",
    summary = "Sign in with Facebook",
    request_body = SignInWithFacebookInput,
    responses((status = 200, description = "OK", body = SessionOutputBody), ValidationFailed)
)]
pub(super) async fn sign_in_with_facebook(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<SignInWithFacebookInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("signInWithFacebook", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let nonce = body.nonce.unwrap_or_default();
    let sc = sign_in_context(body.consent, body.device, &ctx);
    match cases
        .sign_in_with_facebook(&body.token, body.kind.into(), &nonce, &sc)
        .await
    {
        Ok(out) => Json(SessionOutputBody::from(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
