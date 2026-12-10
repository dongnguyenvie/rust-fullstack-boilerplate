//! The 422 bodies of the users operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http::Valid` extractor (or `validate_in`), no database, and the 422 response in the
//! contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use rb_kernel_http::{Json, OpenApiRouter, Path, Query, Valid, routes, validate_in};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::delete_account::*;
use super::link_apple_identity::*;
use super::link_facebook_identity::*;
use super::members::*;
use super::request_email_change::*;
use super::request_phone_change::*;
use super::restore_account::*;
use super::schemas::ConfirmCodeInput;
use super::unlink_identity::*;
use super::update_onboarding::*;
use crate::app::UseCases;

async fn ok_body<T>(Valid(Json(_)): Valid<Json<T>>) -> StatusCode
where
    T: DeserializeOwned + Validate,
{
    StatusCode::NO_CONTENT
}

/// `restoreAccount` checks its rules after the rate limit, with `validate_in`.
async fn restore(Json(body): Json<RestoreAccountInput>) -> axum::response::Response {
    match validate_in("body", &body) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

fn app() -> Router {
    Router::new()
        .route(
            "/me",
            post(ok_body::<UpdateOnboardingInput>).patch(ok_body::<UpdateOnboardingInput>),
        )
        .route("/email-change", post(ok_body::<RequestEmailChangeInput>))
        .route("/phone-change", post(ok_body::<RequestPhoneChangeInput>))
        .route("/confirm", post(ok_body::<ConfirmCodeInput>))
        .route("/deletion", post(ok_body::<DeleteAccountInput>))
        .route("/apple", post(ok_body::<LinkAppleIdentityInput>))
        .route("/facebook", post(ok_body::<LinkFacebookIdentityInput>))
        .route("/restore", post(restore))
        .route(
            "/members",
            get(|Valid(Query(_)): Valid<Query<MembersQuery>>| async { StatusCode::NO_CONTENT }),
        )
        .route(
            "/identities/{id}",
            get(|Valid(Path(_)): Valid<Path<UnlinkIdentityPath>>| async { StatusCode::NO_CONTENT }),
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
    let ct = res
        .headers()
        .get("content-type")
        .map(|v| v.to_str().unwrap().to_owned());
    let bytes = axum::body::to_bytes(res.into_body(), usize::MAX)
        .await
        .unwrap();
    if status == 422 {
        assert_eq!(ct.as_deref(), Some("application/problem+json"));
    }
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
    assert_eq!(v["title"], "Unprocessable Entity");
    v["errors"].clone()
}

fn err(code: &str, location: &str, message: &str) -> Value {
    json!({ "code": code, "location": location, "message": message })
}

#[tokio::test]
async fn update_onboarding_422() {
    let long = "a".repeat(101);
    let e = errors("PATCH", "/me", Some(json!({ "firstName": long }))).await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.firstName", "expected length <= 100")])
    );
    assert_eq!(send("PATCH", "/me", Some(json!({}))).await.0, 204);
    assert_eq!(
        send(
            "PATCH",
            "/me",
            Some(json!({ "firstName": "a".repeat(100) }))
        )
        .await
        .0,
        204
    );
    // a wrong type is refused by the body reader, with its rule code
    let e = errors("PATCH", "/me", Some(json!({ "firstName": 5 }))).await;
    assert_eq!(e[0]["code"], "TYPE");
}

#[tokio::test]
async fn contact_change_422() {
    let e = errors(
        "POST",
        "/email-change",
        Some(json!({ "newEmail": "a".repeat(321) })),
    )
    .await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.newEmail", "expected length <= 320")])
    );

    let e = errors(
        "POST",
        "/phone-change",
        Some(json!({ "newPhone": "1".repeat(33), "country": "VNM" })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.country", "expected length 2"),
            err("LENGTH", "body.newPhone", "expected length <= 32"),
        ]),
        "every broken field at once, sorted by location"
    );
    for country in ["", "VN"] {
        let ok = json!({ "newPhone": "0901234567", "country": country });
        assert_eq!(
            send("POST", "/phone-change", Some(ok)).await.0,
            204,
            "{country:?}"
        );
    }
}

#[tokio::test]
async fn confirm_code_422() {
    let e = errors("POST", "/confirm", Some(json!({ "code": "12ab56" }))).await;
    assert_eq!(
        e,
        json!([err(
            "PATTERN",
            "body.code",
            r"expected string to match pattern ^\s*\d{6}\s*$"
        )])
    );
    for ok in ["123456", " 123456 "] {
        assert_eq!(
            send("POST", "/confirm", Some(json!({ "code": ok })))
                .await
                .0,
            204
        );
    }
}

#[tokio::test]
async fn deletion_and_identities_422() {
    let e = errors(
        "POST",
        "/deletion",
        Some(json!({ "reason": "r".repeat(501) })),
    )
    .await;
    assert_eq!(
        e,
        json!([err("LENGTH", "body.reason", "expected length <= 500")])
    );

    let e = errors(
        "POST",
        "/apple",
        Some(json!({
            "identityToken": "t", "rawNonce": "n", "authorizationCode": "c".repeat(513)
        })),
    )
    .await;
    assert_eq!(
        e,
        json!([err(
            "LENGTH",
            "body.authorizationCode",
            "expected length <= 512"
        )])
    );

    let e = errors(
        "POST",
        "/facebook",
        Some(json!({
            "token": "t".repeat(4097), "kind": "LIMITED_LOGIN", "nonce": "n".repeat(129)
        })),
    )
    .await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.nonce", "expected length <= 128"),
            err("LENGTH", "body.token", "expected length <= 4096"),
        ])
    );
    let e = errors(
        "POST",
        "/facebook",
        Some(json!({ "token": "t", "kind": "PASSWORD" })),
    )
    .await;
    assert_eq!(e[0]["code"], "ENUM", "{e}");

    let e = errors("GET", "/identities/not-a-uuid", None).await;
    assert_eq!(
        e,
        json!([err(
            "UUID",
            "path.id",
            "expected string to be RFC 9562 UUID"
        )])
    );
    let id = rb_kernel_core::ids::new_string();
    assert_eq!(send("GET", &format!("/identities/{id}"), None).await.0, 204);
}

#[tokio::test]
async fn members_query_422() {
    let e = errors("GET", "/members?first=0", None).await;
    assert_eq!(
        e,
        json!([err(
            "RANGE",
            "query.first",
            "expected number between 1 and 50"
        )])
    );
    let q = "q".repeat(101);
    let e = errors("GET", &format!("/members?first=51&query={q}"), None).await;
    assert_eq!(
        e,
        json!([
            err("RANGE", "query.first", "expected number between 1 and 50"),
            err("LENGTH", "query.query", "expected length <= 100"),
        ])
    );
    assert_eq!(send("GET", "/members", None).await.0, 204);
}

#[tokio::test]
async fn restore_account_nested_device_422() {
    let body = json!({
        "restoreToken": "t".repeat(129),
        "device": {
            "deviceId": "nope",
            "platform": "IOS",
            "deviceName": "d".repeat(121),
            "appVersion": "v".repeat(33),
        },
    });
    let e = errors("POST", "/restore", Some(body)).await;
    assert_eq!(
        e,
        json!([
            err("LENGTH", "body.device.appVersion", "expected length <= 32"),
            err(
                "UUID",
                "body.device.deviceId",
                "expected string to be RFC 9562 UUID"
            ),
            err("LENGTH", "body.device.deviceName", "expected length <= 120"),
            err("LENGTH", "body.restoreToken", "expected length <= 128"),
        ])
    );
    let ok = json!({
        "restoreToken": "t",
        "device": { "deviceId": rb_kernel_core::ids::new_string(), "platform": "WEB" },
    });
    assert_eq!(send("POST", "/restore", Some(ok)).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::update_onboarding::update_onboarding))
        .routes(routes!(super::members::members))
        .routes(routes!(super::restore_account::restore_account))
        .routes(routes!(super::unlink_identity::unlink_identity))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    for (path, method) in [
        ("/me", "patch"),
        ("/members", "get"),
        ("/account-restores", "post"),
        ("/me/identities/{id}", "delete"),
    ] {
        let r = &v["paths"][path][method]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{method} {path}: {r}"
        );
    }
}
