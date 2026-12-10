//! The 422 bodies of the photos operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor, no database, and the 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use rb_kernel_core::ids;
use rb_kernel_http::{HttpError, Json, OpenApiRouter, Path, Valid, routes};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::confirm_photo_upload::*;
use super::create_photo_upload::*;
use super::delete_photo::*;
use super::member_photos::*;
use super::reorder_photos::*;
use crate::app::UseCases;

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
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

/// `reorderPhotos` runs the rules of its body, then the uniqueness of the ids.
async fn reorder(Valid(Json(body)): Valid<Json<ReorderPhotosInput>>) -> axum::response::Response {
    match unique_ids(body.ids()) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}

fn app() -> Router {
    Router::new()
        .route("/confirm", post(ok_body::<ConfirmPhotoUploadInput>))
        .route("/upload", post(ok_body::<CreatePhotoUploadInput>))
        .route("/order", post(reorder))
        .route("/photos/{id}", get(ok_path::<DeletePhotoPath>))
        .route("/members/{memberId}", get(ok_path::<MemberPhotosPath>))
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

const UUID: &str = "expected string to be RFC 9562 UUID";

#[tokio::test]
async fn path_ids_422() {
    for (route, name) in [("photos", "id"), ("members", "memberId")] {
        let e = errors("GET", &format!("/{route}/nope"), None).await;
        assert_eq!(e, json!([err("UUID", &format!("path.{name}"), UUID)]));
        let ok = format!("/{route}/{}", ids::new_string());
        assert_eq!(send("GET", &ok, None).await.0, 204);
    }
}

#[tokio::test]
async fn upload_422() {
    let e = errors(
        "POST",
        "/upload",
        Some(json!({ "contentType": "image/png", "sizeBytes": 10_485_761 })),
    )
    .await;
    assert_eq!(
        e,
        json!([err(
            "RANGE",
            "body.sizeBytes",
            "expected number between 1 and 10485760"
        )])
    );
    let e = errors(
        "POST",
        "/upload",
        Some(json!({ "contentType": "image/gif", "sizeBytes": 0 })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err(
                "ENUM",
                "body.contentType",
                "expected value to be one of \"image/jpeg, image/png, image/webp, image/heic\""
            ),
            err(
                "RANGE",
                "body.sizeBytes",
                "expected number between 1 and 10485760"
            ),
        ])
    );
    for (t, _) in crate::domain::PHOTO_CONTENT_TYPES {
        let ok = json!({ "contentType": t, "sizeBytes": 10 });
        assert_eq!(send("POST", "/upload", Some(ok)).await.0, 204, "{t}");
    }

    let e = errors(
        "POST",
        "/confirm",
        Some(json!({ "uploadId": "x", "width": 0, "height": 20001, "position": 9 })),
    )
    .await;
    let side = "expected number between 1 and 20000";
    assert_eq!(
        e,
        json!([
            err("RANGE", "body.height", side),
            err("RANGE", "body.position", "expected number between 0 and 8"),
            err("UUID", "body.uploadId", UUID),
            err("RANGE", "body.width", side),
        ])
    );
}

#[tokio::test]
async fn reorder_422() {
    let ten: Vec<String> = (0..10).map(|_| ids::new_string()).collect();
    let e = errors("POST", "/order", Some(json!({ "ids": ten }))).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.ids", "expected array length <= 9")])
    );
    let e = errors(
        "POST",
        "/order",
        Some(json!({ "ids": ["a", "b", "a", "b"] })),
    )
    .await;
    let repeated = "expected array items to be unique";
    assert_eq!(
        e,
        json!([
            err("UNIQUE", "body.ids[2]", repeated),
            err("UNIQUE", "body.ids[3]", repeated),
        ])
    );
    for ok in [json!({ "ids": ["a", "b"] }), json!({ "ids": null })] {
        assert_eq!(send("POST", "/order", Some(ok)).await.0, 204);
    }
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::confirm_photo_upload::confirm_photo_upload))
        .routes(routes!(super::create_photo_upload::create_photo_upload))
        .routes(routes!(super::delete_photo::delete_photo))
        .routes(routes!(super::member_photos::member_photos))
        .routes(routes!(super::reorder_photos::reorder_photos))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/photos", "post"),
        ("/photos/uploads", "post"),
        ("/photos/{id}", "delete"),
        ("/members/{memberId}/photos", "get"),
        ("/photos/order", "put"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
