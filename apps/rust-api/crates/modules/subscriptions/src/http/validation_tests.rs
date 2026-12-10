//! The 422 bodies of the subscriptions operations (ENG-604): each request DTO behind the real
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

use super::restore_purchases::*;
use super::verify_app_store_purchase::*;
use super::verify_play_purchase::*;
use crate::app::UseCases;

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

fn app() -> Router {
    Router::new()
        .route("/app-store", post(ok_body::<VerifyAppStorePurchaseInput>))
        .route("/play", post(ok_body::<VerifyPlayPurchaseInput>))
        .route("/restore", post(ok_body::<RestorePurchasesInput>))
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

#[tokio::test]
async fn verify_purchase_422() {
    let e = errors(
        "POST",
        "/app-store",
        Some(json!({ "signedTransaction": "" })),
    )
    .await;
    assert_eq!(
        e,
        json!([err(
            "LENGTH",
            "body.signedTransaction",
            "expected length between 1 and 20000"
        )])
    );
    let body = json!({ "productId": "", "purchaseToken": "t".repeat(4001) });
    let e = errors("POST", "/play", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.productId",
                "expected length between 1 and 200"
            ),
            err(
                "LENGTH",
                "body.purchaseToken",
                "expected length between 1 and 4000"
            ),
        ])
    );
    let ok = json!({ "productId": "p", "purchaseToken": "t".repeat(4000) });
    assert_eq!(send("POST", "/play", Some(ok)).await.0, 204);
}

#[tokio::test]
async fn restore_purchases_422() {
    let many: Vec<String> = (0..101).map(|i| i.to_string()).collect();
    let body = json!({
        "store": "APP_STORE", "signedTransactions": many, "purchaseTokens": many,
    });
    let e = errors("POST", "/restore", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.purchaseTokens",
                "expected array length <= 100"
            ),
            err(
                "LENGTH",
                "body.signedTransactions",
                "expected array length <= 100"
            ),
        ])
    );
    let ok = json!({ "store": "APP_STORE", "signedTransactions": many[..100] });
    assert_eq!(send("POST", "/restore", Some(ok)).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(
            super::verify_app_store_purchase::verify_app_store_purchase
        ))
        .routes(routes!(super::verify_play_purchase::verify_play_purchase))
        .routes(routes!(super::restore_purchases::restore_purchases))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/subscriptions/app-store/purchases", "post"),
        ("/subscriptions/play/purchases", "post"),
        ("/subscriptions/restore", "post"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
