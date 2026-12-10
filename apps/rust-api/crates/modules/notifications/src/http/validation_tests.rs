//! The 422 bodies of the notifications operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor (or `validate_in`), no database, and the 422 response in the
//! contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{delete, get, post};
use rb_kernel_http::{Json, OpenApiRouter, Query, Valid, routes, validate_in};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::admin_campaigns::*;
use super::register_push_token::*;
use super::schemas::CampaignContent;
use super::unregister_push_token::*;
use super::unsubscribe_marketing_email::*;
use crate::app::UseCases;

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

async fn ok_query<T>(Valid(Query(_)): Valid<Query<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

/// `unsubscribeMarketingEmail` checks its rules after the rate limit, with `validate_in`.
async fn unsubscribe(
    Json(body): Json<UnsubscribeMarketingEmailInputBody>,
) -> axum::response::Response {
    match validate_in("body", &body) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

fn app() -> Router {
    Router::new()
        .route(
            "/campaigns",
            get(ok_query::<AdminCampaignsQuery>).merge(post(ok_body::<CampaignContent>)),
        )
        .route(
            "/push-tokens",
            post(ok_body::<RegisterPushTokenInputBody>)
                .merge(delete(ok_query::<UnregisterPushTokenQuery>)),
        )
        .route("/unsubscribe", post(unsubscribe))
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

fn campaign() -> Value {
    json!({
        "name": "n", "segment": "ALL_OPTED_IN",
        "subjectEn": "s", "subjectVi": "s", "bodyEn": "b", "bodyVi": "b",
    })
}

#[tokio::test]
async fn campaign_content_422_lists_every_field() {
    let mut body = campaign();
    body["name"] = json!("");
    body["subjectEn"] = json!("s".repeat(151));
    body["previewVi"] = json!("p".repeat(201));
    body["bodyEn"] = json!("b".repeat(5001));
    body["ctaLabelEn"] = json!("l".repeat(41));
    body["ctaUrl"] = json!("not a url");
    let e = errors("POST", "/campaigns", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.bodyEn",
                "expected length between 1 and 5000"
            ),
            err("LENGTH", "body.ctaLabelEn", "expected length <= 40"),
            err("URL", "body.ctaUrl", "expected string to be RFC 3986 uri"),
            err("LENGTH", "body.name", "expected length between 1 and 120"),
            err("LENGTH", "body.previewVi", "expected length <= 200"),
            err(
                "LENGTH",
                "body.subjectEn",
                "expected length between 1 and 150"
            ),
        ])
    );
    // an empty ctaUrl is none
    let mut ok = campaign();
    ok["ctaUrl"] = json!("");
    assert_eq!(send("POST", "/campaigns", Some(ok)).await.0, 204);
    let mut ok = campaign();
    ok["ctaUrl"] = json!("https://example.com/a");
    assert_eq!(send("POST", "/campaigns", Some(ok)).await.0, 204);
}

#[tokio::test]
async fn campaigns_query_422() {
    for first in [0, 101] {
        let e = errors("GET", &format!("/campaigns?first={first}"), None).await;
        assert_eq!(
            e,
            json!([err(
                "RANGE",
                "query.first",
                "expected number between 1 and 100"
            )])
        );
    }
    assert_eq!(send("GET", "/campaigns", None).await.0, 204);
}

#[tokio::test]
async fn push_token_422() {
    let body = json!({ "token": "t".repeat(301), "deviceId": "", "platform": "IOS" });
    let e = errors("POST", "/push-tokens", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.deviceId",
                "expected length between 1 and 200"
            ),
            err("LENGTH", "body.token", "expected length between 1 and 300"),
        ])
    );
    let uri = format!("/push-tokens?token={}", "t".repeat(301));
    let e = errors("DELETE", &uri, None).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "query.token", "expected length <= 300")])
    );
    assert_eq!(send("DELETE", "/push-tokens", None).await.0, 204);
}

#[tokio::test]
async fn unsubscribe_422() {
    for token in [String::new(), "t".repeat(201)] {
        let e = errors("POST", "/unsubscribe", Some(json!({ "token": token }))).await;
        assert_eq!(
            e,
            json!([err(
                "LENGTH",
                "body.token",
                "expected length between 1 and 200"
            )])
        );
    }
    let ok = json!({ "token": "t".repeat(200) });
    assert_eq!(send("POST", "/unsubscribe", Some(ok)).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::admin_campaigns::admin_campaigns))
        .routes(routes!(super::admin_create_campaign::admin_create_campaign))
        .routes(routes!(super::admin_update_campaign::admin_update_campaign))
        .routes(routes!(super::register_push_token::register_push_token))
        .routes(routes!(super::unregister_push_token::unregister_push_token))
        .routes(routes!(
            super::unsubscribe_marketing_email::unsubscribe_marketing_email
        ))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/admin/campaigns", "get"),
        ("/admin/campaigns", "post"),
        ("/admin/campaigns/{id}", "put"),
        ("/push-tokens", "post"),
        ("/push-tokens", "delete"),
        ("/marketing-email-unsubscriptions", "post"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
