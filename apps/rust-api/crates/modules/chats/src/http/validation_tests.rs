//! The 422 bodies of the chats operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor, no database, and the 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::routing::{get, post};
use rb_kernel_core::ids;
use rb_kernel_http::{Json, OpenApiRouter, Path, Query, Valid, routes};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::conversation::*;
use super::conversations::*;
use super::create_chat_photo_upload::*;
use super::create_conversation::*;
use super::mark_conversation_read::*;
use super::messages::*;
use super::send_message::*;
use super::set_conversation_viewing::*;
use super::set_typing::*;
use super::unsend_message::*;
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

async fn ok_query<T>(Valid(Query(_)): Valid<Query<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

fn app() -> Router {
    Router::new()
        .route("/conversations", get(ok_query::<ConversationsQuery>))
        .route(
            "/new-conversation",
            post(ok_body::<CreateConversationInputBody>),
        )
        .route("/messages-query", get(ok_query::<MessagesQuery>))
        .route("/send", post(ok_body::<SendMessageInputBody>))
        .route("/read", post(ok_body::<MarkConversationReadInputBody>))
        .route("/photo-upload", post(ok_body::<CreateChatUploadInputBody>))
        .route(
            "/conversation/{conversationId}",
            get(ok_path::<ConversationPath>),
        )
        .route("/messages/{conversationId}", get(ok_path::<MessagesPath>))
        .route("/send/{conversationId}", get(ok_path::<SendMessagePath>))
        .route(
            "/read/{conversationId}",
            get(ok_path::<MarkConversationReadPath>),
        )
        .route("/typing/{conversationId}", get(ok_path::<SetTypingPath>))
        .route(
            "/viewing/{conversationId}",
            get(ok_path::<SetConversationViewingPath>),
        )
        .route("/unsend/{messageId}", get(ok_path::<UnsendMessagePath>))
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
    for (route, name) in [
        ("conversation", "conversationId"),
        ("messages", "conversationId"),
        ("send", "conversationId"),
        ("read", "conversationId"),
        ("typing", "conversationId"),
        ("viewing", "conversationId"),
        ("unsend", "messageId"),
    ] {
        let e = errors("GET", &format!("/{route}/not-a-uuid"), None).await;
        assert_eq!(
            e,
            json!([err("UUID", &format!("path.{name}"), UUID)]),
            "{route}"
        );
        let ok = format!("/{route}/{}", ids::new_string());
        assert_eq!(send("GET", &ok, None).await.0, 204, "{route}");
    }
}

#[tokio::test]
async fn page_queries_422() {
    let range = err("RANGE", "query.first", "expected number between 1 and 100");
    for uri in ["/conversations?first=0", "/conversations?first=101"] {
        assert_eq!(errors("GET", uri, None).await, json!([range]), "{uri}");
    }
    let e = errors("GET", "/messages-query?first=0&before=x&after=y", None).await;
    assert_eq!(
        e,
        json!([
            err("UUID", "query.after", UUID),
            err("UUID", "query.before", UUID),
            range,
        ])
    );
    // an empty cursor id reads as none
    for uri in ["/conversations", "/messages-query?before=&after="] {
        assert_eq!(send("GET", uri, None).await.0, 204, "{uri}");
    }
}

#[tokio::test]
async fn message_bodies_422() {
    let e = errors(
        "POST",
        "/send",
        Some(json!({ "clientMessageId": "", "photoUploadId": "x" })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err(
                "LENGTH",
                "body.clientMessageId",
                "expected length between 1 and 64"
            ),
            err("UUID", "body.photoUploadId", UUID),
        ])
    );
    let ok = json!({ "clientMessageId": "c".repeat(64), "photoUploadId": "" });
    assert_eq!(send("POST", "/send", Some(ok)).await.0, 204);

    let e = errors("POST", "/read", Some(json!({ "messageId": "x" }))).await;
    assert_eq!(e, json!([err("UUID", "body.messageId", UUID)]));
    let e = errors(
        "POST",
        "/new-conversation",
        Some(json!({ "memberId": "x" })),
    )
    .await;
    assert_eq!(e, json!([err("UUID", "body.memberId", UUID)]));
    let e = errors(
        "POST",
        "/photo-upload",
        Some(json!({ "contentType": "image/jpeg", "sizeBytes": 0 })),
    )
    .await;
    assert_eq!(
        e,
        json!([err("RANGE", "body.sizeBytes", "expected number >= 1")])
    );
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::conversation::conversation))
        .routes(routes!(super::conversations::conversations))
        .routes(routes!(
            super::create_chat_photo_upload::create_chat_photo_upload
        ))
        .routes(routes!(super::create_conversation::create_conversation))
        .routes(routes!(
            super::mark_conversation_read::mark_conversation_read
        ))
        .routes(routes!(super::messages::messages))
        .routes(routes!(super::send_message::send_message))
        .routes(routes!(
            super::set_conversation_viewing::set_conversation_viewing
        ))
        .routes(routes!(super::set_typing::set_typing))
        .routes(routes!(super::unsend_message::unsend_message))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/conversations/{conversationId}", "get"),
        ("/conversations", "get"),
        ("/chat-uploads/photos", "post"),
        ("/conversations", "post"),
        ("/conversations/{conversationId}/read", "post"),
        ("/conversations/{conversationId}/messages", "get"),
        ("/conversations/{conversationId}/messages", "post"),
        ("/conversations/{conversationId}/viewing", "put"),
        ("/conversations/{conversationId}/typing", "post"),
        ("/messages/{messageId}/unsend", "post"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
