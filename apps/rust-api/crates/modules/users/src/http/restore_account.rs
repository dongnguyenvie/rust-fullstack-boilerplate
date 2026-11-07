//! `restoreAccount`: `POST /v1/account-restores`, public and rate limited per client address
//! (Go `restoreRule`, 10 per 10 minutes).

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderValue, header};
use axum::response::{IntoResponse, Response};
use chrono::{DateTime, Utc};
use rb_kernel_core::enums::DevicePlatform;
use rb_kernel_core::{AppError, FieldError, ids};
use rb_kernel_http::{HttpError, Json, RequestContext};
use rb_mod_auth_port as port;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::app::UseCases;
use crate::domain::clip_user_agent;

// The device a session belongs to.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = RestoreDeviceInput)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DeviceInput {
    /// UUID generated and persisted by the client
    #[schema(format = Uuid)]
    device_id: String,
    #[schema(inline)]
    platform: Platform,
    #[schema(max_length = 120)]
    device_name: Option<String>,
    #[schema(max_length = 32)]
    app_version: Option<String>,
}

// The platform of a device.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
enum Platform {
    #[serde(rename = "IOS")]
    Ios,
    #[serde(rename = "ANDROID")]
    Android,
    #[serde(rename = "WEB")]
    Web,
}

impl From<Platform> for DevicePlatform {
    fn from(p: Platform) -> Self {
        match p {
            Platform::Ios => DevicePlatform::Ios,
            Platform::Android => DevicePlatform::Android,
            Platform::Web => DevicePlatform::Web,
        }
    }
}

// The token of `extra.restoreToken` in the `ACCOUNT_PENDING_DELETION` error.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RestoreAccountInput {
    #[schema(max_length = 128)]
    restore_token: String,
    device: DeviceInput,
}

// The member a session belongs to.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct RestoredUser {
    id: String,
    #[schema(required = true)]
    email: Option<String>,
    #[schema(required = true)]
    name: Option<String>,
    status: String,
}

// A new or refreshed session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RestoredSession {
    access_token: String,
    refresh_token: String,
    access_token_expires_at: DateTime<Utc>,
    user: RestoredUser,
    is_new_user: bool,
    needs_consent: bool,
}

// The new session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct RestoreAccountOutputBody {
    session: RestoredSession,
}

impl From<port::AuthPayload> for RestoreAccountOutputBody {
    fn from(p: port::AuthPayload) -> Self {
        Self {
            session: RestoredSession {
                access_token: p.access_token,
                refresh_token: p.refresh_token,
                access_token_expires_at: p.access_token_expires_at,
                user: RestoredUser {
                    id: p.user.id,
                    email: p.user.email,
                    name: p.user.name,
                    status: p.user.status,
                },
                is_new_user: p.is_new_user,
                needs_consent: p.needs_consent,
            },
        }
    }
}

fn invalid(location: &str, message: &str) -> Response {
    HttpError(AppError::validation([FieldError::new(location, message)])).into_response()
}

#[utoipa::path(
    post,
    path = "/account-restores",
    operation_id = "restoreAccount",
    tag = "users",
    summary = "Restore a deleted account with the token of the sign-in error",
    request_body = RestoreAccountInput,
    responses((status = 200, description = "OK", body = RestoreAccountOutputBody))
)]
pub(super) async fn restore_account(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<RestoreAccountInput>,
) -> Response {
    if let Some(wait) = cases.restore_retry_after(&ctx.client.ip).await {
        let mut res = HttpError(AppError::rate_limited()).into_response();
        let secs = wait.as_secs_f64().ceil() as u64;
        res.headers_mut()
            .insert(header::RETRY_AFTER, HeaderValue::from(secs));
        return res;
    }
    if body.restore_token.chars().count() > 128 {
        return invalid("body.restoreToken", "expected length <= 128");
    }
    let d = body.device;
    if !ids::valid(&d.device_id) {
        return invalid(
            "body.device.deviceId",
            "expected string to be RFC 4122 uuid",
        );
    }
    if d.device_name
        .as_deref()
        .is_some_and(|v| v.chars().count() > 120)
    {
        return invalid("body.device.deviceName", "expected length <= 120");
    }
    if d.app_version
        .as_deref()
        .is_some_and(|v| v.chars().count() > 32)
    {
        return invalid("body.device.appVersion", "expected length <= 32");
    }
    let device = port::DeviceInput {
        device_id: d.device_id,
        platform: DevicePlatform::from(d.platform).as_str().to_owned(),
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

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/account-restores answers {session}, 422 on a bad deviceId, 429 with Retry-After past 10 calls, RESTORE_UNAVAILABLE for a bad token"]
    fn restore_account_http() {}
}
