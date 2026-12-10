//! `restoreAccount`: `POST /v1/account-restores`, public and rate limited per client address (10
//! per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use rb_kernel_core::AppError;
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use rb_mod_auth_port as port;
use rb_mod_auth_port::schemas::{AuthPayloadBody, DeviceInputBody};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use crate::app::UseCases;
use crate::domain::clip_user_agent;

// The token of `extra.restoreToken` in the `ACCOUNT_PENDING_DELETION` error.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RestoreAccountInput {
    #[schema(max_length = 128)]
    #[validate(length(max = 128))]
    restore_token: String,
    #[validate(nested)]
    device: DeviceInputBody,
}

// The new session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct RestoreAccountOutputBody {
    session: AuthPayloadBody,
}

impl From<port::AuthPayload> for RestoreAccountOutputBody {
    fn from(p: port::AuthPayload) -> Self {
        Self { session: p.into() }
    }
}

#[utoipa::path(
    post,
    path = "/account-restores",
    operation_id = "restoreAccount",
    tag = "users",
    summary = "Restore a deleted account with the token of the sign-in error",
    request_body = RestoreAccountInput,
    responses((status = 200, description = "OK", body = RestoreAccountOutputBody), ValidationFailed)
)]
pub(super) async fn restore_account(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<RestoreAccountInput>,
) -> Response {
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Some(wait) = cases.restore_retry_after(&ctx.client.ip).await {
        return HttpError(AppError::rate_limited_for(wait)).into_response();
    }
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    let d = body.device;
    let device = port::DeviceInput {
        device_id: d.device_id,
        platform: d.platform.as_str().to_owned(),
        device_name: d.device_name,
        app_version: d.app_version,
    };
    let ip = if ctx.client.ip.is_empty() {
        "unknown".to_owned()
    } else {
        ctx.client.ip.clone()
    };
    let meta = port::ClientMeta {
        ip,
        user_agent: clip_user_agent(&ctx.client.user_agent),
    };
    match cases
        .restore_account(&body.restore_token, &device, &meta)
        .await
    {
        Ok(p) => Json(RestoreAccountOutputBody::from(p)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}
