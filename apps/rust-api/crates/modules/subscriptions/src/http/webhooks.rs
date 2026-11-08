//! The store webhooks (Go `transport/http/webhooks.go`): no member auth and not in the OpenAPI
//! document, so they are plain axum routes on the module router (nested under `/v1` like Go's):
//! - `POST /webhooks/app-store`: App Store Server Notifications v2 (SUB-13), signed payload;
//! - `POST /webhooks/google-play`: Play Real-time Developer Notifications over Pub/Sub push
//!   (SUB-13), Google-signed Authorization JWT.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use rb_kernel_core::{AppError, codes};
use rb_kernel_http::HttpError;
use serde::Deserialize;

use crate::app::{PlayPush, UseCases};
use crate::domain::constants::WEBHOOK_BODY_MAX;

fn unauthorized() -> Response {
    HttpError(AppError::unauthenticated("unauthorized")).into_response()
}

fn malformed() -> Response {
    HttpError(AppError::bad_request(
        codes::BAD_REQUEST,
        "malformed message",
    ))
    .into_response()
}

fn empty_object() -> Response {
    (StatusCode::OK, axum::Json(serde_json::json!({}))).into_response()
}

fn is_invalid(e: &AppError) -> bool {
    e.code() == codes::INVALID_PURCHASE
}

#[derive(Debug, Deserialize)]
struct AppStoreBody {
    #[serde(default, rename = "signedPayload")]
    signed_payload: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PushMessage {
    #[serde(default)]
    data: String,
    #[serde(default)]
    message_id: String,
}

#[derive(Debug, Deserialize)]
struct PubSubPush {
    message: Option<PushMessage>,
}

pub(super) async fn app_store(State(cases): State<Arc<UseCases>>, body: Bytes) -> Response {
    let raw = &body[..body.len().min(WEBHOOK_BODY_MAX)];
    let Ok(b) = serde_json::from_slice::<AppStoreBody>(raw) else {
        return unauthorized();
    };
    if b.signed_payload.is_empty() {
        return unauthorized();
    }
    match cases.handle_app_store_notification(&b.signed_payload).await {
        Ok(()) => empty_object(),
        Err(e) if is_invalid(&e) => unauthorized(),
        Err(e) => HttpError(e).into_response(),
    }
}

pub(super) async fn google_play(
    State(cases): State<Arc<UseCases>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let auth = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    if !cases.verify_play_push(auth).await {
        return unauthorized();
    }
    let raw = &body[..body.len().min(WEBHOOK_BODY_MAX)];
    let Ok(b) = serde_json::from_slice::<PubSubPush>(raw) else {
        return malformed();
    };
    // An envelope without a message is an empty (invalid) push.
    let push = b.message.map_or_else(PlayPush::default, |m| PlayPush {
        message_id: m.message_id,
        data: m.data,
    });
    match cases.handle_play_push(&push).await {
        Ok(()) => empty_object(),
        Err(e) if is_invalid(&e) => malformed(),
        Err(e) => HttpError(e).into_response(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/webhooks/app-store is 401 on bad JSON, an empty or forged signedPayload; a verified notification is applied once and answers {}"]
    fn app_store_webhook() {}

    #[test]
    #[ignore = "test ticket: http: POST /v1/webhooks/google-play is 401 without a valid push JWT, 400 malformed message on a bad envelope or data; a verified push is applied once and answers {}"]
    fn google_play_webhook() {}
}
