//! The 422 bodies of the admin operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http` extractor (`Valid`, or `validate_in` after a rate limit), no database, and the
//! 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use rb_kernel_http::{Json, OpenApiRouter, Path, Query, Valid, routes, validate_in};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::admin_audit_log::*;
use super::admin_change_password::*;
use super::admin_confirm_totp::*;
use super::admin_create_account::*;
use super::admin_disable_account::*;
use super::admin_enable_account::*;
use super::admin_metrics::*;
use super::admin_refresh::*;
use super::admin_reset_totp::*;
use super::admin_set_account_role::*;
use super::admin_setup_totp::*;
use super::admin_sign_in::*;
use super::admin_users::*;
use crate::app::{Metrics, UseCases};

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

/// A handler that checks a rate limit first runs the rules itself, with `validate_in`.
async fn after_limit<T>(Json(body): Json<T>) -> Response
where
    T: DeserializeOwned + Validate,
{
    match validate_in("body", &body) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

async fn ok_query<T>(Valid(Query(_)): Valid<Query<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

async fn ok_path<T>(Valid(Path(_)): Valid<Path<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate + Send,
{
    StatusCode::NO_CONTENT
}

fn app() -> Router {
    Router::new()
        .route("/sign-in", post(after_limit::<SignInBody>))
        .route("/refresh", post(after_limit::<RefreshBody>))
        .route("/totp-setup", post(after_limit::<ChallengeBody>))
        // `adminConfirmTotp` and `adminVerifyTotp`
        .route("/totp-code", post(after_limit::<CodeBody>))
        .route("/password", post(ok_body::<ChangePasswordBody>))
        .route("/accounts", post(ok_body::<CreateAccountBody>))
        .route("/disable/{id}", get(ok_path::<AdminDisableAccountPath>))
        .route("/enable/{id}", get(ok_path::<AdminEnableAccountPath>))
        .route("/reset-totp/{id}", get(ok_path::<AdminResetTotpPath>))
        .route("/role/{id}", get(ok_path::<AdminSetAccountRolePath>))
        .route("/audit-log", get(ok_query::<AdminAuditLogQuery>))
        .route("/metrics", get(ok_query::<AdminMetricsQuery>))
        .route("/users", get(ok_query::<AdminUsersQuery>))
}

async fn send(method: &str, uri: &str, body: Option<Value>) -> (u16, Value) {
    let mut req = Request::builder().method(method).uri(uri);
    let body = match body {
        Some(v) => {
            req = req.header("content-type", "application/json");
            Body::from(v.to_string())
        }
        None => Body::empty(),
    };
    let res = app().oneshot(req.body(body).unwrap()).await.unwrap();
    let status = res.status().as_u16();
    let bytes = axum::body::to_bytes(res.into_body(), usize::MAX)
        .await
        .unwrap();
    let v = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap()
    };
    (status, v)
}

/// The `errors` of a 422, after checking the envelope.
async fn errors(method: &str, uri: &str, body: Option<Value>) -> Value {
    let (status, v) = send(method, uri, body).await;
    assert_eq!(status, 422, "{v}");
    assert_eq!(v["code"], "VALIDATION_FAILED");
    v["errors"].clone()
}

async fn accepted(method: &str, uri: &str, body: Option<Value>) {
    let (status, v) = send(method, uri, body).await;
    assert_eq!(status, 204, "{uri}: {v}");
}

fn err(code: &str, location: &str, message: &str) -> Value {
    json!({ "code": code, "location": location, "message": message })
}

const UUID_MESSAGE: &str = "expected string to be RFC 9562 UUID";

#[tokio::test]
async fn sign_in_and_session_422() {
    let e = errors(
        "POST",
        "/sign-in",
        Some(json!({ "email": "nope", "password": "" })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err(
                "EMAIL",
                "body.email",
                "expected string to be RFC 5322 email"
            ),
            err(
                "LENGTH",
                "body.password",
                "expected length between 1 and 256"
            ),
        ])
    );
    let long = format!("{}@b.co", "a".repeat(250));
    let e = errors(
        "POST",
        "/sign-in",
        Some(json!({ "email": long, "password": "p" })),
    )
    .await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.email", "expected length <= 254")])
    );
    // the surrounding white space is trimmed by the use case, not refused
    accepted(
        "POST",
        "/sign-in",
        Some(json!({ "email": " a@b.co ", "password": "p" })),
    )
    .await;

    let e = errors("POST", "/refresh", Some(json!({ "refreshToken": "" }))).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.refreshToken", "expected length >= 1")])
    );
    let e = errors(
        "POST",
        "/password",
        Some(json!({ "currentPassword": "", "newPassword": "short" })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.currentPassword",
                "expected length between 1 and 256"
            ),
            err(
                "LENGTH",
                "body.newPassword",
                "expected length between 12 and 256"
            ),
        ])
    );
}

#[tokio::test]
async fn totp_422() {
    let e = errors("POST", "/totp-setup", Some(json!({ "challengeId": "" }))).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.challengeId", "expected length >= 1")])
    );
    let e = errors(
        "POST",
        "/totp-code",
        Some(json!({ "challengeId": "", "code": "123" })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.challengeId", "expected length >= 1"),
            err("LENGTH", "body.code", "expected length between 6 and 16"),
        ])
    );
    accepted(
        "POST",
        "/totp-code",
        Some(json!({ "challengeId": "c", "code": "123456" })),
    )
    .await;
}

#[tokio::test]
async fn accounts_422() {
    let e = errors(
        "POST",
        "/accounts",
        Some(json!({ "email": "nope", "role": "admin" })),
    )
    .await;
    assert_eq!(
        e,
        json!([err(
            "EMAIL",
            "body.email",
            "expected string to be RFC 5322 email"
        )])
    );
    let id = rb_kernel_core::ids::new_string();
    for op in ["disable", "enable", "reset-totp", "role"] {
        let e = errors("GET", &format!("/{op}/nope"), None).await;
        assert_eq!(e, json!([err("UUID", "path.id", UUID_MESSAGE)]), "{op}");
        accepted("GET", &format!("/{op}/{id}"), None).await;
    }
}

#[tokio::test]
async fn audit_log_query_422() {
    let action = "a".repeat(101);
    let e = errors(
        "GET",
        &format!(
            "/audit-log?first=101&actorId=x&targetUserId=y&action={action}&from=z&to=2026-01-01"
        ),
        None,
    )
    .await;
    let date = "expected string to be RFC 3339 date-time";
    assert_eq!(
        e,
        json!([
            err("LENGTH", "query.action", "expected length <= 100"),
            err("UUID", "query.actorId", UUID_MESSAGE),
            err("RANGE", "query.first", "expected number between 1 and 100"),
            err("TYPE", "query.from", date),
            err("UUID", "query.targetUserId", UUID_MESSAGE),
            err("TYPE", "query.to", date),
        ])
    );
    // an empty string is no filter
    accepted(
        "GET",
        "/audit-log?actorId=&targetUserId=&action=&from=&to=",
        None,
    )
    .await;
    accepted("GET", "/audit-log?from=2026-01-01T00:00:00Z", None).await;
}

#[tokio::test]
async fn users_query_422() {
    let e = errors("GET", "/users?first=0", None).await;
    assert_eq!(
        e,
        json!([err(
            "RANGE",
            "query.first",
            "expected number between 1 and 100"
        )])
    );
    accepted("GET", "/users", None).await;
}

#[tokio::test]
async fn metrics_query_422() {
    let missing = json!([
        err("REQUIRED", "query.from", "required"),
        err("LENGTH", "query.metrics", "expected length >= 1"),
        err("REQUIRED", "query.to", "required"),
    ]);
    assert_eq!(errors("GET", "/metrics", None).await, missing);
    let empty = "/metrics?from=&to=&metrics=,&platform=";
    assert_eq!(errors("GET", empty, None).await, missing);

    let range = "from=2026-01-01&to=2026-01-31";
    for (query, location) in [
        ("metrics=DAU,NOPE", "query.metrics"),
        ("metrics=DAU&platform=TV", "query.platform"),
    ] {
        let e = errors("GET", &format!("/metrics?{range}&{query}"), None).await;
        assert_eq!(e[0]["code"], "ENUM", "{e}");
        assert_eq!(e[0]["location"], location, "{e}");
    }
    for list in ["DAU,SIGN_UPS", "DAU%2CSIGN_UPS"] {
        accepted(
            "GET",
            &format!("/metrics?{range}&metrics={list}&platform=IOS"),
            None,
        )
        .await;
    }
    // a date the use case cannot read is its own refusal (`INVALID_RANGE`), not a field rule
    accepted("GET", "/metrics?from=x&to=y&metrics=DAU", None).await;
}

fn assert_422(doc: &Value, operations: &[(&str, &str)]) {
    for (path, method) in operations {
        let r = &doc["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::admin_sign_in::admin_sign_in))
        .routes(routes!(super::admin_refresh::admin_refresh))
        .routes(routes!(super::admin_change_password::admin_change_password))
        .routes(routes!(super::admin_setup_totp::admin_setup_totp))
        .routes(routes!(super::admin_confirm_totp::admin_confirm_totp))
        .routes(routes!(super::admin_verify_totp::admin_verify_totp))
        .routes(routes!(super::admin_create_account::admin_create_account))
        .routes(routes!(super::admin_disable_account::admin_disable_account))
        .routes(routes!(super::admin_enable_account::admin_enable_account))
        .routes(routes!(super::admin_reset_totp::admin_reset_totp))
        .routes(routes!(
            super::admin_set_account_role::admin_set_account_role
        ))
        .routes(routes!(super::admin_audit_log::admin_audit_log))
        .routes(routes!(super::admin_users::admin_users))
        .split_for_parts();
    assert_422(
        &serde_json::to_value(doc).unwrap(),
        &[
            ("/admin/auth/sign-in", "post"),
            ("/admin/auth/refresh", "post"),
            ("/admin/auth/change-password", "post"),
            ("/admin/auth/totp/setup", "post"),
            ("/admin/auth/totp/confirm", "post"),
            ("/admin/auth/totp/verify", "post"),
            ("/admin/accounts", "post"),
            ("/admin/accounts/{id}/disable", "post"),
            ("/admin/accounts/{id}/enable", "post"),
            ("/admin/accounts/{id}/reset-totp", "post"),
            ("/admin/accounts/{id}/role", "put"),
            ("/admin/audit-log", "get"),
            ("/admin/users", "get"),
        ],
    );
    let (_, doc) = OpenApiRouter::<Arc<Metrics>>::new()
        .routes(routes!(super::admin_metrics::admin_metrics))
        .split_for_parts();
    assert_422(
        &serde_json::to_value(doc).unwrap(),
        &[("/admin/metrics", "get")],
    );
}
