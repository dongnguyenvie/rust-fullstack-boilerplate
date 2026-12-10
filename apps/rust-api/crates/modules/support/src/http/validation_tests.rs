//! The 422 bodies of the support operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http` extractor (`Valid`, or `validate_in` after a rate limit), no database, and the
//! 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use rb_kernel_http::{Json, OpenApiRouter, Query, Valid, routes, validate_in};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::admin_close_support_request::*;
use super::admin_support_requests::*;
use super::create_support_screenshot_upload::*;
use super::submit_support_request::*;
use crate::app::UseCases;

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

fn app() -> Router {
    Router::new()
        .route(
            "/requests",
            post(after_limit::<SubmitSupportRequestInputBody>),
        )
        .route(
            "/screenshots",
            post(ok_body::<CreateSupportScreenshotUploadInputBody>),
        )
        .route("/close", post(ok_body::<AdminCloseSupportRequestInputBody>))
        .route("/inbox", get(ok_query::<AdminSupportRequestsQuery>))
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
async fn submit_support_request_422() {
    let message = "expected length between 10 and 2000";
    let e = errors(
        "POST",
        "/requests",
        Some(json!({
            "category": "BUG",
            "message": "   short      ",
            "email": "e".repeat(255),
            "appVersion": "v".repeat(33),
            "attachmentFileId": "nope",
        })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.appVersion", "expected length <= 32"),
            err("UUID", "body.attachmentFileId", UUID_MESSAGE),
            err("LENGTH", "body.email", "expected length <= 254"),
            err("LENGTH", "body.message", message),
        ])
    );
    let long = json!({ "category": "BUG", "message": "x".repeat(2001) });
    assert_eq!(
        errors("POST", "/requests", Some(long)).await,
        json!([err("LENGTH", "body.message", message)])
    );
    // characters after trimming, not bytes
    for ok in ["é".repeat(2000), format!("  {}  ", "x".repeat(10))] {
        let body = json!({ "category": "BUG", "message": ok });
        accepted("POST", "/requests", Some(body)).await;
    }
}

#[tokio::test]
async fn screenshot_upload_422() {
    let e = errors(
        "POST",
        "/screenshots",
        Some(json!({ "filename": "", "contentType": "image/png", "fileSize": 5242881 })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err(
                "RANGE",
                "body.fileSize",
                "expected number between 1 and 5242880"
            ),
            err(
                "LENGTH",
                "body.filename",
                "expected length between 1 and 255"
            ),
        ])
    );
    accepted(
        "POST",
        "/screenshots",
        Some(json!({ "filename": "s.png", "contentType": "image/png", "fileSize": 1 })),
    )
    .await;
}

#[tokio::test]
async fn admin_support_422() {
    let e = errors("POST", "/close", Some(json!({ "note": "n".repeat(2001) }))).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.note", "expected length <= 2000")])
    );
    accepted("POST", "/close", Some(json!({}))).await;

    for first in [0, 101] {
        let e = errors("GET", &format!("/inbox?first={first}"), None).await;
        assert_eq!(
            e,
            json!([err(
                "RANGE",
                "query.first",
                "expected number between 1 and 100"
            )])
        );
    }
    accepted("GET", "/inbox?first=100", None).await;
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
        .routes(routes!(
            super::submit_support_request::submit_support_request
        ))
        .routes(routes!(
            super::create_support_screenshot_upload::create_support_screenshot_upload
        ))
        .routes(routes!(
            super::admin_support_requests::admin_support_requests
        ))
        .routes(routes!(
            super::admin_close_support_request::admin_close_support_request
        ))
        .split_for_parts();
    assert_422(
        &serde_json::to_value(doc).unwrap(),
        &[
            ("/support-requests", "post"),
            ("/support-requests/screenshots", "post"),
            ("/admin/support-requests", "get"),
            ("/admin/support-requests/{id}/close", "post"),
        ],
    );
}
