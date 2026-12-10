//! The 422 bodies of the safety operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor, no database, and the 422 response in the
//! contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::routing::post;
use rb_kernel_http::{Json, OpenApiRouter, Valid, routes};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::block_user::*;
use super::report_user::*;
use crate::app::UseCases;

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

fn app() -> Router {
    Router::new()
        .route("/blocks", post(ok_body::<BlockUserInputBody>))
        .route("/reports", post(ok_body::<ReportUserInputBody>))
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
    assert_eq!(v["status"], 422);
    v["errors"].clone()
}

fn err(code: &str, location: &str, message: &str) -> Value {
    json!({ "code": code, "location": location, "message": message })
}

fn bad_uuid(location: &str) -> Value {
    err("UUID", location, "expected string to be RFC 9562 UUID")
}

#[tokio::test]
async fn block_user_422() {
    let e = errors("POST", "/blocks", Some(json!({ "userId": "nope" }))).await;
    assert_eq!(e, json!([bad_uuid("body.userId")]));
    let id = rb_kernel_core::ids::new_string();
    assert_eq!(
        send("POST", "/blocks", Some(json!({ "userId": id })))
            .await
            .0,
        204
    );
}

#[tokio::test]
async fn report_user_422_lists_every_field() {
    let body = json!({
        "userId": "nope",
        "reason": "OTHER",
        "details": "d".repeat(501),
        "context": "CHAT",
        "conversationId": "nope",
    });
    let e = errors("POST", "/reports", Some(body)).await;
    assert_eq!(
        e,
        json!([
            bad_uuid("body.conversationId"),
            err("LENGTH", "body.details", "expected length <= 500"),
            bad_uuid("body.userId"),
        ])
    );
    let id = rb_kernel_core::ids::new_string();
    let ok = json!({
        "userId": id, "reason": "OTHER", "details": "d".repeat(500), "context": "PROFILE",
    });
    assert_eq!(send("POST", "/reports", Some(ok)).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::block_user::block_user))
        .routes(routes!(super::report_user::report_user))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [("/safety/blocks", "post"), ("/safety/reports", "post")] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
