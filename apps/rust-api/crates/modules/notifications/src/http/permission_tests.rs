//! A staff operation checks the permission before the rules of its input (ENG-604): staff without
//! it get 403 whatever they sent, staff with it get the 422. No database: both answers come first.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::body::Body;
use axum::http::Request;
use rb_kernel_http::{AdminPrincipal, AdminValidator, GuardState, OpenApiRouter, ValidateFuture};
use serde_json::{Value, json};
use tower::ServiceExt;

use crate::app::testing::Harness;

/// The bearer token is the role.
struct RoleToken;

impl AdminValidator for RoleToken {
    fn validate_admin_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, AdminPrincipal> {
        Box::pin(std::future::ready(Ok(AdminPrincipal {
            admin_id: rb_kernel_core::ids::new_string(),
            session_id: "s".into(),
            role: token.to_owned(),
        })))
    }
}

async fn status_and_code(
    method: &str,
    path: &str,
    role: &str,
    body: Option<Value>,
) -> (u16, Value) {
    let h = Harness::offline();
    h.cases.guards().bind_admin(Arc::new(RoleToken)).unwrap();
    let (router, _) = OpenApiRouter::new()
        .nest("/v1", super::router(h.cases.clone()))
        .split_for_parts();
    let req = Request::builder()
        .method(method)
        .uri(path)
        .header("authorization", format!("Bearer {role}"));
    let req = match body {
        Some(b) => req
            .header("content-type", "application/json")
            .body(Body::from(b.to_string())),
        None => req.body(Body::empty()),
    }
    .unwrap();
    let res = router.oneshot(req).await.unwrap();
    let status = res.status().as_u16();
    let bytes = axum::body::to_bytes(res.into_body(), usize::MAX)
        .await
        .unwrap();
    let v: Value = serde_json::from_slice(&bytes).unwrap_or_default();
    (status, v["code"].clone())
}

/// Every staff operation with rules, each with an input that breaks one.
fn invalid_requests() -> Vec<(&'static str, String, Option<Value>)> {
    let content = json!({
        "name": "", "segment": "ALL_OPTED_IN",
        "subjectEn": "s", "subjectVi": "s", "bodyEn": "b", "bodyVi": "b",
    });
    let id = rb_kernel_core::ids::new_string();
    vec![
        ("GET", "/v1/admin/campaigns?first=0".into(), None),
        ("POST", "/v1/admin/campaigns".into(), Some(content.clone())),
        ("PUT", format!("/v1/admin/campaigns/{id}"), Some(content)),
    ]
}

#[tokio::test]
async fn without_the_permission_invalid_input_is_403() {
    for (method, path, body) in invalid_requests() {
        let got = status_and_code(method, &path, "moderator", body).await;
        assert_eq!(got, (403, json!("PERMISSION_REQUIRED")), "{method} {path}");
    }
}

#[tokio::test]
async fn with_the_permission_invalid_input_is_422() {
    for (method, path, body) in invalid_requests() {
        let got = status_and_code(method, &path, "admin", body).await;
        assert_eq!(got, (422, json!("VALIDATION_FAILED")), "{method} {path}");
    }
}
