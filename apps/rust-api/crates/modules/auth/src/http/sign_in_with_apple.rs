//! `signInWithApple`: `POST /v1/auth/apple`, public and rate limited per hashed client address (10
//! per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentInput, DeviceInput, SessionOutputBody, rate_limited, sign_in_context};
use crate::app::{AppleSignIn, SignInContext, UseCases};

// The name Apple sends on the first sign-in only.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AppleFullNameInput {
    #[schema(max_length = 100, nullable = false)]
    #[validate(length(max = 100))]
    given_name: Option<String>,
    #[schema(max_length = 100, nullable = false)]
    #[validate(length(max = 100))]
    family_name: Option<String>,
}

// An Apple identity token. rawNonce is the un-hashed nonce (the token carries its SHA-256);
// authorizationCode is exchanged so the grant can be revoked (ACC-17).
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SignInWithAppleInput {
    identity_token: String,
    raw_nonce: String,
    #[schema(nullable = false)]
    #[validate(nested)]
    full_name: Option<AppleFullNameInput>,
    #[schema(max_length = 512, nullable = false)]
    #[validate(length(max = 512))]
    authorization_code: Option<String>,
    #[schema(nullable = false)]
    #[validate(nested)]
    consent: Option<ConsentInput>,
    #[validate(nested)]
    device: DeviceInput,
}

impl SignInWithAppleInput {
    /// Splits the use case input from the sign-in context.
    fn into_parts(self, ctx: &RequestContext) -> (AppleSignIn, SignInContext) {
        let (given_name, family_name) = match self.full_name {
            Some(n) => (
                n.given_name.unwrap_or_default(),
                n.family_name.unwrap_or_default(),
            ),
            None => (String::new(), String::new()),
        };
        let sc = sign_in_context(self.consent, self.device, ctx);
        let authorization_code = self.authorization_code.unwrap_or_default();
        let input = AppleSignIn {
            identity_token: self.identity_token,
            raw_nonce: self.raw_nonce,
            given_name,
            family_name,
            authorization_code,
        };
        (input, sc)
    }
}

#[utoipa::path(
    post,
    path = "/auth/apple",
    operation_id = "signInWithApple",
    tag = "auth",
    summary = "Sign in with Apple",
    request_body = SignInWithAppleInput,
    responses((status = 200, description = "OK", body = SessionOutputBody), ValidationFailed)
)]
pub(super) async fn sign_in_with_apple(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<SignInWithAppleInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases
        .public_retry_after("signInWithApple", &ctx.client.ip)
        .await
    {
        return rate_limited(wait);
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let (input, sc) = body.into_parts(&ctx);
    match cases.sign_in_with_apple(&input, &sc).await {
        Ok(out) => Json(SessionOutputBody::from(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
