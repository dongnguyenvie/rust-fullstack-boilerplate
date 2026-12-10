//! The 422 bodies of the auth operations (ENG-604): each request DTO behind the real
//! `rb_kernel_http` extractor (`validate_in` for the public ones, which check their rate limit
//! first; `Valid` for `acceptConsent`), no database, and the 422 response in the contract.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use rb_kernel_http::{Json, OpenApiRouter, Valid, routes, validate_in};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tower::ServiceExt;
use validator::Validate;

use super::accept_consent::AcceptConsentInput;
use super::refresh_session::RefreshSessionInput;
use super::request_email_otp::RequestEmailOtpInput;
use super::request_phone_otp::RequestPhoneOtpInput;
use super::schemas::VerifyOtpInput;
use super::sign_in_with_apple::SignInWithAppleInput;
use super::sign_in_with_facebook::SignInWithFacebookInput;
use super::sign_in_with_google::SignInWithGoogleInput;
use crate::app::UseCases;

/// What a rate-limited handler does once the limit lets the request through.
async fn limited<T>(Json(body): Json<T>) -> Response
where
    T: DeserializeOwned + Validate,
{
    match validate_in("body", &body) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

fn app() -> Router {
    Router::new()
        .route(
            "/consent",
            post(|Valid(Json(_)): Valid<Json<AcceptConsentInput>>| async {
                StatusCode::NO_CONTENT
            }),
        )
        .route("/refresh", post(limited::<RefreshSessionInput>))
        .route("/email-otp", post(limited::<RequestEmailOtpInput>))
        .route("/phone-otp", post(limited::<RequestPhoneOtpInput>))
        .route("/verify", post(limited::<VerifyOtpInput>))
        .route("/apple", post(limited::<SignInWithAppleInput>))
        .route("/facebook", post(limited::<SignInWithFacebookInput>))
        .route("/google", post(limited::<SignInWithGoogleInput>))
}

async fn send(uri: &str, body: Value) -> (u16, Value) {
    let req = Request::builder()
        .method("POST")
        .uri(uri)
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap();
    let res = app().oneshot(req).await.unwrap();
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
async fn errors(uri: &str, body: Value) -> Value {
    let (status, v) = send(uri, body).await;
    assert_eq!(status, 422, "{v}");
    assert_eq!(v["code"], "VALIDATION_FAILED");
    v["errors"].clone()
}

fn err(code: &str, location: &str, message: &str) -> Value {
    json!({ "code": code, "location": location, "message": message })
}

fn uuid_err(location: &str) -> Value {
    err("UUID", location, "expected string to be RFC 9562 UUID")
}

fn too_long(location: &str, max: usize) -> Value {
    err("LENGTH", location, &format!("expected length <= {max}"))
}

fn device() -> Value {
    json!({ "deviceId": rb_kernel_core::ids::new_string(), "platform": "IOS" })
}

fn bad_device() -> Value {
    json!({
        "deviceId": "nope",
        "platform": "IOS",
        "deviceName": "d".repeat(121),
        "appVersion": "v".repeat(33),
    })
}

fn bad_consent() -> Value {
    json!({ "termsVersion": "t".repeat(33), "privacyVersion": "p".repeat(33) })
}

/// The errors of [`bad_consent`] and [`bad_device`] together, in location order.
fn context_errors() -> Vec<Value> {
    vec![
        too_long("body.consent.privacyVersion", 32),
        too_long("body.consent.termsVersion", 32),
        too_long("body.device.appVersion", 32),
        uuid_err("body.device.deviceId"),
        too_long("body.device.deviceName", 120),
    ]
}

#[tokio::test]
async fn consent_422() {
    let e = errors("/consent", bad_consent()).await;
    assert_eq!(
        e,
        json!([
            too_long("body.privacyVersion", 32),
            too_long("body.termsVersion", 32),
        ])
    );
    let ok = json!({ "termsVersion": "t".repeat(32), "privacyVersion": "1" });
    assert_eq!(send("/consent", ok).await.0, 204);
}

#[tokio::test]
async fn refresh_session_422() {
    let e = errors("/refresh", json!({ "refreshToken": "r", "deviceId": "x" })).await;
    assert_eq!(e, json!([uuid_err("body.deviceId")]));
}

#[tokio::test]
async fn request_otp_422() {
    let e = errors("/email-otp", json!({ "email": "a".repeat(321) })).await;
    assert_eq!(e, json!([too_long("body.email", 320)]));

    // an empty country is refused too: only leaving it out means "none"
    for country in ["", "V", "VNM"] {
        let body = json!({ "phone": "1".repeat(33), "country": country });
        let e = errors("/phone-otp", body).await;
        assert_eq!(
            e,
            json!([
                err("LENGTH", "body.country", "expected length 2"),
                too_long("body.phone", 32),
            ]),
            "{country:?}"
        );
    }
    for ok in [
        json!({ "phone": "0901234567" }),
        json!({ "phone": "0901234567", "country": "VN" }),
    ] {
        assert_eq!(send("/phone-otp", ok).await.0, 204);
    }
}

#[tokio::test]
async fn verify_otp_422() {
    let body = json!({
        "challengeId": "nope",
        "code": "1".repeat(17),
        "consent": bad_consent(),
        "device": bad_device(),
    });
    let e = errors("/verify", body).await;
    let mut want = vec![uuid_err("body.challengeId"), too_long("body.code", 16)];
    want.extend(context_errors());
    assert_eq!(e, Value::Array(want));
    let ok = json!({
        "challengeId": rb_kernel_core::ids::new_string(),
        "code": "123456",
        "device": device(),
    });
    assert_eq!(send("/verify", ok).await.0, 204);
}

#[tokio::test]
async fn social_sign_in_422() {
    let body = json!({
        "identityToken": "t",
        "rawNonce": "n",
        "fullName": { "givenName": "g".repeat(101), "familyName": "f".repeat(101) },
        "authorizationCode": "c".repeat(513),
        "consent": bad_consent(),
        "device": bad_device(),
    });
    let e = errors("/apple", body).await;
    let mut want = vec![too_long("body.authorizationCode", 512)];
    want.extend(context_errors());
    want.push(too_long("body.fullName.familyName", 100));
    want.push(too_long("body.fullName.givenName", 100));
    assert_eq!(e, Value::Array(want));

    let body = json!({
        "token": "t".repeat(4097),
        "kind": "LIMITED_LOGIN",
        "nonce": "n".repeat(129),
        "device": device(),
    });
    let e = errors("/facebook", body).await;
    assert_eq!(
        e,
        json!([too_long("body.nonce", 128), too_long("body.token", 4096)])
    );

    let body = json!({ "idToken": "t", "consent": bad_consent(), "device": bad_device() });
    let e = errors("/google", body).await;
    assert_eq!(e, Value::Array(context_errors()));
    let ok = json!({ "idToken": "t", "device": device() });
    assert_eq!(send("/google", ok).await.0, 204);
}

#[test]
fn contract_lists_the_422() {
    let (_, doc) = OpenApiRouter::<Arc<UseCases>>::new()
        .routes(routes!(super::accept_consent::accept_consent))
        .routes(routes!(super::refresh_session::refresh_session))
        .routes(routes!(super::request_email_otp::request_email_otp))
        .routes(routes!(super::request_phone_otp::request_phone_otp))
        .routes(routes!(super::verify_email_otp::verify_email_otp))
        .routes(routes!(super::verify_phone_otp::verify_phone_otp))
        .routes(routes!(super::sign_in_with_apple::sign_in_with_apple))
        .routes(routes!(super::sign_in_with_facebook::sign_in_with_facebook))
        .routes(routes!(super::sign_in_with_google::sign_in_with_google))
        .split_for_parts();
    let v = serde_json::to_value(doc).unwrap();
    let paths = v["paths"].as_object().unwrap();
    assert_eq!(paths.len(), 9);
    for (path, item) in paths {
        let r = &item["post"]["responses"]["422"];
        assert_eq!(
            r["content"]["application/problem+json"]["schema"]["$ref"],
            "#/components/schemas/Problem",
            "{path}: {r}"
        );
    }
}
