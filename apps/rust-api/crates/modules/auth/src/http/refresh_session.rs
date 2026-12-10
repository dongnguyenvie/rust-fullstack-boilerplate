//! `refreshSession`: `POST /v1/auth/sessions/refresh`, public and rate limited per hashed client
//! address (100 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_core::AppError;
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{SessionOutputBody, client_meta};
use crate::app::UseCases;

// Rotates the refresh token of the device.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RefreshSessionInput {
    refresh_token: String,
    #[schema(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    device_id: String,
}

#[utoipa::path(
    post,
    path = "/auth/sessions/refresh",
    operation_id = "refreshSession",
    tag = "auth",
    summary = "Rotate the refresh token",
    request_body = RefreshSessionInput,
    responses((status = 200, description = "OK", body = SessionOutputBody), ValidationFailed)
)]
pub(super) async fn refresh_session(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<RefreshSessionInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases.refresh_retry_after(&ctx.client.ip).await {
        return HttpError(AppError::rate_limited_for(wait)).into_response();
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let meta = client_meta(&ctx);
    match cases
        .refresh_session(&body.refresh_token, &body.device_id, &meta)
        .await
    {
        Ok(out) => Json(SessionOutputBody::from(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
