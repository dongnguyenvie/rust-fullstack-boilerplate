//! The 422 body of `adminPublishLegalDocument` (ENG-604) and the tri-state fields of
//! `adminUpdateAppConfig`, no database.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use rb_kernel_http::{Json, OpenApiRouter, routes, validate_in};
use serde_json::{Value, json};
use tower::ServiceExt;

use super::admin_publish_legal_document::AdminPublishLegalDocumentInputBody;
use super::admin_update_app_config::AdminUpdateAppConfigBody;
use crate::app::UseCases;
use crate::domain::SettingsChanges;

/// What the handler does once the permission check lets the request through.
async fn publish(Json(body): Json<AdminPublishLegalDocumentInputBody>) -> Response {
    match validate_in("body", &body) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

async fn send(body: Value) -> (u16, Value) {
    let req = Request::builder()
        .method("POST")
        .uri("/publish")
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap();
    let app = Router::new().route("/publish", post(publish));
    let res = app.oneshot(req).await.unwrap();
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

fn document(version: &str, content: &str) -> Value {
    json!({ "type": "TERMS", "locale": "en", "version": version, "content": content })
}

#[tokio::test]
async fn publish_legal_document_422() {
    for content in [String::new(), "c".repeat(200_001)] {
        let (status, v) = send(document("not a version", &content)).await;
        assert_eq!(status, 422, "{v}");
        assert_eq!(v["code"], "VALIDATION_FAILED");
        assert_eq!(
            v["errors"],
            json!([
                {
                    "code": "LENGTH",
                    "location": "body.content",
                    "message": "expected length between 1 and 200000",
                },
                {
                    "code": "PATTERN",
                    "location": "body.version",
                    "message": "expected string to match pattern",
                },
            ])
        );
    }
    assert_eq!(send(document("2026-11-01", "text")).await.0, 204);
}

fn changes(body: Value) -> SettingsChanges {
    serde_json::from_value::<AdminUpdateAppConfigBody>(body)
        .unwrap()
        .into()
}

#[test]
fn update_app_config_tells_left_out_from_null() {
    assert_eq!(changes(json!({})), SettingsChanges::default());
    let c = changes(json!({
        "minVersionIos": null,
        "storeUrlIos": "https://example.com",
        "maintenanceEnabled": true,
        "maintenanceEndsAt": null,
    }));
    assert_eq!(
        c,
        SettingsChanges {
            min_version_ios: Some(None),
            store_url_ios: Some(Some("https://example.com".to_owned())),
            maintenance_enabled: Some(true),
            maintenance_ends_at: Some(None),
            ..SettingsChanges::default()
        }
    );
    // the flag cannot be cleared
    assert_eq!(
        changes(json!({ "maintenanceEnabled": null })),
        SettingsChanges::default()
    );
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(
            super::admin_publish_legal_document::admin_publish_legal_document
        ))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    let r = &v["paths"]["/admin/legal-documents"]["post"]["responses"]["422"];
    assert_eq!(
        r["content"]["application/problem+json"]["schema"]["$ref"], "#/components/schemas/Problem",
        "{r}"
    );
}
