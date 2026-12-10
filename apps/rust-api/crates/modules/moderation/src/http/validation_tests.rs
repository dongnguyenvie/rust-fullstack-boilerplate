//! The 422 bodies of the moderation operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor, no database, and the 422 response in the
//! contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::routing::{get, post};
use rb_kernel_http::{Json, OpenApiRouter, Path, Query, Valid, routes};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::acknowledge_moderation_notice::*;
use super::admin_add_ban_entry::*;
use super::admin_appeal_queue::*;
use super::admin_ban_entries::*;
use super::admin_decide_ban_appeal::*;
use super::admin_dismiss_flag::*;
use super::admin_flag_queue::*;
use super::admin_moderate_user::*;
use super::admin_moderation_actions::*;
use super::admin_remove_ban_entry::*;
use super::admin_report::*;
use super::admin_report_queue::*;
use super::admin_resolve_report::*;
use super::queue_schemas::ClaimInputBody;
use super::submit_ban_appeal::*;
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

async fn ok_path<T>(Valid(Path(_)): Valid<Path<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate + Send + 'static,
{
    StatusCode::NO_CONTENT
}

fn app() -> Router {
    Router::new()
        .route(
            "/notices/{id}",
            get(ok_path::<AcknowledgeModerationNoticePath>),
        )
        .route("/flags/{id}", get(ok_path::<AdminDismissFlagPath>))
        .route("/reports/{id}", get(ok_path::<AdminReportPath>))
        .route("/appeals/{id}", get(ok_path::<AdminDecideBanAppealPath>))
        .route("/ban-entries/{id}", get(ok_path::<AdminRemoveBanEntryPath>))
        .route("/resolve/{id}", get(ok_path::<AdminResolveReportPath>))
        .route(
            "/users/{userId}/actions",
            get(ok_path::<AdminModerationActionsPath>),
        )
        .route("/moderate/{userId}", get(ok_path::<AdminModerateUserPath>))
        .route("/appeal-queue", get(ok_query::<AdminAppealQueueQuery>))
        .route("/ban-queue", get(ok_query::<AdminBanEntriesQuery>))
        .route("/flag-queue", get(ok_query::<AdminFlagQueueQuery>))
        .route("/report-queue", get(ok_query::<AdminReportQueueQuery>))
        .route("/add-ban", post(ok_body::<AdminAddBanEntryInputBody>))
        .route("/remove-ban", post(ok_body::<AdminRemoveBanEntryInputBody>))
        .route("/decide", post(ok_body::<AdminDecideBanAppealInputBody>))
        .route("/moderate", post(ok_body::<AdminModerateUserInputBody>))
        .route("/resolve", post(ok_body::<AdminResolveReportInputBody>))
        .route("/claims", post(ok_body::<ClaimInputBody>))
        .route("/appeals", post(ok_body::<SubmitBanAppealInputBody>))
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
async fn path_ids_422() {
    let id = rb_kernel_core::ids::new_string();
    for base in [
        "/notices",
        "/flags",
        "/reports",
        "/appeals",
        "/ban-entries",
        "/resolve",
    ] {
        let e = errors("GET", &format!("{base}/nope"), None).await;
        assert_eq!(e, json!([bad_uuid("path.id")]), "{base}");
        assert_eq!(send("GET", &format!("{base}/{id}"), None).await.0, 204);
    }
    for uri in ["/users/nope/actions", "/moderate/nope"] {
        let e = errors("GET", uri, None).await;
        assert_eq!(e, json!([bad_uuid("path.userId")]), "{uri}");
    }
}

#[tokio::test]
async fn queue_page_size_422() {
    for base in [
        "/appeal-queue",
        "/ban-queue",
        "/flag-queue",
        "/report-queue",
    ] {
        for first in [0, 101] {
            let e = errors("GET", &format!("{base}?first={first}"), None).await;
            assert_eq!(
                e,
                json!([err(
                    "RANGE",
                    "query.first",
                    "expected number between 1 and 100"
                )]),
                "{base}"
            );
        }
        assert_eq!(send("GET", base, None).await.0, 204, "{base}");
    }
}

#[tokio::test]
async fn ban_entries_422() {
    let body = json!({
        "kind": "EMAIL", "value": "", "reason": "r".repeat(65), "note": "n".repeat(2001),
    });
    let e = errors("POST", "/add-ban", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.note", "expected length <= 2000"),
            err("LENGTH", "body.reason", "expected length <= 64"),
            err("LENGTH", "body.value", "expected length between 1 and 320"),
        ])
    );
    let e = errors(
        "POST",
        "/remove-ban",
        Some(json!({ "note": "n".repeat(2001) })),
    )
    .await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.note", "expected length <= 2000")])
    );
}

#[tokio::test]
async fn sanctions_422() {
    let body = json!({ "type": "WARN", "reason": "r".repeat(65), "note": "n".repeat(2001) });
    let e = errors("POST", "/moderate", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.note", "expected length <= 2000"),
            err("LENGTH", "body.reason", "expected length <= 64"),
        ])
    );
    let body = json!({ "decision": "UPHOLD", "note": "n".repeat(2001) });
    let e = errors("POST", "/decide", Some(body)).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.note", "expected length <= 2000")])
    );
}

#[tokio::test]
async fn resolve_report_nested_action_422() {
    let body = json!({
        "decision": "ACTION",
        "note": "n".repeat(2001),
        "action": { "type": "WARN", "reason": "r".repeat(65) },
    });
    let e = errors("POST", "/resolve", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.action.reason", "expected length <= 64"),
            err("LENGTH", "body.note", "expected length <= 2000"),
        ])
    );
}

#[tokio::test]
async fn claim_422() {
    let body = json!({ "type": "REPORT", "id": "nope" });
    let e = errors("POST", "/claims", Some(body)).await;
    assert_eq!(e, json!([bad_uuid("body.id")]));
}

#[tokio::test]
async fn submit_ban_appeal_422() {
    for token in [String::new(), "t".repeat(201)] {
        let body = json!({ "appealToken": token, "message": "m" });
        let e = errors("POST", "/appeals", Some(body)).await;
        assert_eq!(
            e,
            json!([err(
                "LENGTH",
                "body.appealToken",
                "expected length between 1 and 200"
            )])
        );
    }
    // the message length stays in the use case (`MESSAGE_LENGTH`)
    let ok = json!({ "appealToken": "t", "message": "" });
    assert_eq!(send("POST", "/appeals", Some(ok)).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(
            super::acknowledge_moderation_notice::acknowledge_moderation_notice
        ))
        .routes(routes!(super::admin_add_ban_entry::admin_add_ban_entry))
        .routes(routes!(super::admin_appeal_queue::admin_appeal_queue))
        .routes(routes!(super::admin_ban_entries::admin_ban_entries))
        .routes(routes!(
            super::admin_claim_queue_item::admin_claim_queue_item
        ))
        .routes(routes!(
            super::admin_decide_ban_appeal::admin_decide_ban_appeal
        ))
        .routes(routes!(super::admin_dismiss_flag::admin_dismiss_flag))
        .routes(routes!(super::admin_flag_queue::admin_flag_queue))
        .routes(routes!(super::admin_moderate_user::admin_moderate_user))
        .routes(routes!(
            super::admin_moderation_actions::admin_moderation_actions
        ))
        .routes(routes!(
            super::admin_release_queue_item::admin_release_queue_item
        ))
        .routes(routes!(
            super::admin_remove_ban_entry::admin_remove_ban_entry
        ))
        .routes(routes!(super::admin_report::admin_report))
        .routes(routes!(super::admin_report_queue::admin_report_queue))
        .routes(routes!(super::admin_resolve_report::admin_resolve_report))
        .routes(routes!(super::submit_ban_appeal::submit_ban_appeal))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/moderation/notices/{id}/acknowledge", "post"),
        ("/moderation/appeals", "post"),
        ("/admin/moderation/ban-entries", "post"),
        ("/admin/moderation/ban-entries", "get"),
        ("/admin/moderation/ban-entries/{id}/remove", "post"),
        ("/admin/moderation/appeals", "get"),
        ("/admin/moderation/appeals/{id}/decide", "post"),
        ("/admin/moderation/claims", "post"),
        ("/admin/moderation/claims/release", "post"),
        ("/admin/moderation/flags", "get"),
        ("/admin/moderation/flags/{id}/dismiss", "post"),
        ("/admin/moderation/users/{userId}/actions", "get"),
        ("/admin/moderation/users/{userId}/actions", "post"),
        ("/admin/moderation/reports", "get"),
        ("/admin/moderation/reports/{id}", "get"),
        ("/admin/moderation/reports/{id}/resolve", "post"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
