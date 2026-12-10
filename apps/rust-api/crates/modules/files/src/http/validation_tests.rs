//! The 422 bodies of the files operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor, no database, and the 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::routing::post;
use rb_kernel_http::{Json, OpenApiRouter, Valid, routes};
use serde_json::{Value, json};
use tower::ServiceExt;

use super::create_presigned_upload::*;
use crate::app::UseCases;

fn app() -> Router {
    Router::new().route(
        "/uploads",
        post(
            |Valid(Json(_)): Valid<Json<CreatePresignedUploadBody>>| async {
                StatusCode::NO_CONTENT
            },
        ),
    )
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
    (status, serde_json::from_slice(&bytes).unwrap_or_default())
}

/// The `errors` of a 422, after checking the envelope.
async fn errors(method: &str, uri: &str, body: Option<Value>) -> Value {
    let (status, v) = send(method, uri, body).await;
    assert_eq!(status, 422, "{v}");
    assert_eq!(v["code"], "VALIDATION_FAILED");
    v["errors"].clone()
}

fn err(code: &str, location: &str, message: &str) -> Value {
    json!({ "code": code, "location": location, "message": message })
}

fn upload(filename: &str, folder: &str, file_size: i64, expires_in: i64) -> Value {
    json!({
        "filename": filename, "folder": folder, "contentType": "image/png",
        "fileSize": file_size, "featureType": "PROFILE_PHOTO", "expiresIn": expires_in,
    })
}

#[tokio::test]
async fn presigned_upload_422() {
    let e = errors("POST", "/uploads", Some(upload("", "a b", 0, 59))).await;
    assert_eq!(
        e,
        json!([
            err(
                "RANGE",
                "body.expiresIn",
                "expected number between 60 and 3600"
            ),
            err(
                "RANGE",
                "body.fileSize",
                "expected number between 1 and 20971520"
            ),
            err(
                "LENGTH",
                "body.filename",
                "expected length between 1 and 255"
            ),
            err(
                "PATTERN",
                "body.folder",
                "expected string to match pattern ^[a-zA-Z0-9/_-]{1,100}$"
            ),
        ])
    );
    for ok in [
        upload("a.png", "avatars/2026_a-b", 1, 60),
        upload(&"a".repeat(255), &"f".repeat(100), 20_971_520, 3600),
    ] {
        assert_eq!(send("POST", "/uploads", Some(ok)).await.0, 204);
    }
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(
            super::create_presigned_upload::create_presigned_upload
        ))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    let r = &v["paths"]["/files/uploads"]["post"]["responses"]["422"];
    assert_eq!(
        r["content"]["application/problem+json"]["schema"]["$ref"], "#/components/schemas/Problem",
        "{r}"
    );
}
