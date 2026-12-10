//! Extractors whose rejection is a problem (ENG-585): the axum [`axum::Json`],
//! [`axum::extract::Query`] and [`axum::extract::Path`] with the status axum picks and the
//! transport code of that status: a body or parameter the schema refuses is 422 `VALIDATION_FAILED`
//! (RB-1 Decisions), bad JSON syntax 400 `BAD_REQUEST`, a missing JSON content type 415, a body
//! over the limit 413; the rejection text goes in `errors[0]` with its location and rule code
//! (`TYPE`, `REQUIRED`, `ENUM`).
//!
//! [`Valid`] wraps one of them and then runs the DTO's `validator` rules (ENG-604): a broken rule
//! is the same 422 with one `errors[]` member `{ code, location, message }` per rule.

use axum::extract::path::ErrorKind;
use axum::extract::rejection::{JsonRejection, PathRejection, QueryRejection};
use axum::extract::{FromRequest, FromRequestParts, Request};
use axum::http::request::Parts;
use axum::response::{IntoResponse, Response};
use rb_kernel_core::enums::ValidationRule;
use rb_kernel_core::{AppError, FieldError, problem, validate};
use serde::Serialize;
use serde::de::DeserializeOwned;
use validator::Validate;

use crate::error::HttpError;

/// A JSON body in, or a JSON body out.
#[derive(Debug, Clone, Copy, Default)]
pub struct Json<T>(pub T);

impl<T, S> FromRequest<S> for Json<T>
where
    T: DeserializeOwned,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        match axum::Json::<T>::from_request(req, state).await {
            Ok(axum::Json(v)) => Ok(Self(v)),
            Err(e) => Err(json_rejection(&e)),
        }
    }
}

impl<T: Serialize> IntoResponse for Json<T> {
    fn into_response(self) -> Response {
        axum::Json(self.0).into_response()
    }
}

/// The query string.
#[derive(Debug, Clone, Copy, Default)]
pub struct Query<T>(pub T);

impl<T, S> FromRequestParts<S> for Query<T>
where
    T: DeserializeOwned,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        match axum::extract::Query::<T>::from_request_parts(parts, state).await {
            Ok(axum::extract::Query(v)) => Ok(Self(v)),
            Err(e) => Err(query_rejection(&e)),
        }
    }
}

/// The path parameters.
#[derive(Debug, Clone, Copy, Default)]
pub struct Path<T>(pub T);

impl<T, S> FromRequestParts<S> for Path<T>
where
    T: DeserializeOwned + Send,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        match axum::extract::Path::<T>::from_request_parts(parts, state).await {
            Ok(axum::extract::Path(v)) => Ok(Self(v)),
            Err(e) => Err(path_rejection(&e)),
        }
    }
}

/// A [`Json`], [`Query`] or [`Path`] whose value passed its `validator` rules (ENG-604):
/// `Valid(Json(body)): Valid<Json<UpdateThingInput>>`. A broken rule is 422 `VALIDATION_FAILED`
/// located under `body`, `query` or `path`. Rules that need I/O run in the use case
/// ([`rb_kernel_core::validate::Violations`]).
#[derive(Debug, Clone, Copy, Default)]
pub struct Valid<E>(pub E);

/// A validated JSON body.
pub type ValidJson<T> = Valid<Json<T>>;
/// A validated query string.
pub type ValidQuery<T> = Valid<Query<T>>;
/// Validated path parameters.
pub type ValidPath<T> = Valid<Path<T>>;

/// Runs the `validator` rules of `v`, found in `place` (`body`, `query`, `path`): what [`Valid`]
/// does, for a handler that must check something first (a rate limit that counts every attempt).
pub fn validate_in<T: Validate>(place: &str, v: &T) -> Result<(), HttpError> {
    v.validate()
        .map_err(|e| HttpError(validate::problem(place, &e)))
}

impl<T, S> FromRequest<S> for Valid<Json<T>>
where
    T: DeserializeOwned + Validate,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        let Json(v) = Json::<T>::from_request(req, state).await?;
        validate_in("body", &v)?;
        Ok(Self(Json(v)))
    }
}

impl<T, S> FromRequestParts<S> for Valid<Query<T>>
where
    T: DeserializeOwned + Validate,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let Query(v) = Query::<T>::from_request_parts(parts, state).await?;
        validate_in("query", &v)?;
        Ok(Self(Query(v)))
    }
}

impl<T, S> FromRequestParts<S> for Valid<Path<T>>
where
    T: DeserializeOwned + Validate + Send,
    S: Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let Path(v) = Path::<T>::from_request_parts(parts, state).await?;
        validate_in("path", &v)?;
        Ok(Self(Path(v)))
    }
}

/// The rule of a serde data error: a missing field, a value outside an enum, else a wrong type.
fn serde_rule(text: &str) -> ValidationRule {
    if text.contains("missing field `") {
        ValidationRule::Required
    } else if text.contains("unknown variant `") {
        ValidationRule::Enum
    } else {
        ValidationRule::Type
    }
}

fn json_rejection(e: &JsonRejection) -> HttpError {
    rejection(e.status().as_u16(), "body", e.body_text())
}

fn query_rejection(e: &QueryRejection) -> HttpError {
    // A query that does not deserialise is a value the schema refuses: 422.
    let text = e.body_text();
    let msg = text
        .strip_prefix("Failed to deserialize query string: ")
        .unwrap_or(&text);
    // serde_urlencoded words a field error `<field>: <message>`.
    let field = msg.split_once(": ").filter(|(f, _)| !f.contains(' '));
    match field.and_then(|(f, m)| enum_error("query", Some(f), m)) {
        Some(err) => err,
        None => validation("query", text),
    }
}

fn path_rejection(e: &PathRejection) -> HttpError {
    let status = e.status().as_u16();
    // A path value of the wrong type is 422; a missing route parameter is the server's bug.
    let status = if status == 400 { 422 } else { status };
    let text = e.body_text();
    if status == 422 {
        let key = match e {
            PathRejection::FailedToDeserializePathParams(f) => match f.kind() {
                ErrorKind::ParseErrorAtKey { key, .. }
                | ErrorKind::DeserializeError { key, .. } => Some(key.as_str()),
                _ => None,
            },
            _ => None,
        };
        if let Some(err) = enum_error("path", key, &text) {
            return err;
        }
        return validation("path", text);
    }
    rejection(status, "path", text)
}

/// The wording of a value outside an enum (`expected value to be one of A, B`), from serde's
/// ``unknown variant `X`, expected one of `A`, `B` `` inside `msg`.
fn enum_error(place: &str, name: Option<&str>, msg: &str) -> Option<HttpError> {
    let rest = msg.split_once("unknown variant `")?.1;
    let (value, rest) = rest.split_once('`')?;
    let list = rest.split_once("expected ")?.1;
    let list = list.strip_prefix("one of ").unwrap_or(list);
    let values: Vec<&str> = list
        .split(", ")
        .map(|v| v.trim().trim_matches('`'))
        .collect();
    let location = match name {
        Some(n) => format!("{place}.{n}"),
        None => place.to_owned(),
    };
    let field = FieldError::rule(
        location,
        ValidationRule::Enum,
        format!("expected value to be one of {}", values.join(", ")),
    )
    .with_value(value);
    Some(HttpError(
        AppError::new(422, problem::transport_code(422), "validation failed").with_details([field]),
    ))
}

fn validation(location: &str, text: String) -> HttpError {
    let rule = serde_rule(&text);
    HttpError(
        AppError::new(422, problem::transport_code(422), "validation failed")
            .with_details([FieldError::rule(location, rule, text)]),
    )
}

fn rejection(status: u16, location: &str, text: String) -> HttpError {
    let err = AppError::new(status, problem::transport_code(status), text.clone());
    let err = match status {
        422 => err.with_details([FieldError::rule(location, serde_rule(&text), text)]),
        s if s < 500 => err.with_details([FieldError::new(location, text)]),
        _ => err,
    };
    HttpError(err)
}

#[cfg(test)]
mod tests {
    use super::{HttpError, enum_error};
    use crate::testutil::*;

    #[test]
    fn enum_422_shape() {
        let msg = "Failed to deserialize query string: type: unknown variant `bogus`, expected one of `TERMS`, `PRIVACY`";
        for (name, location) in [(Some("type"), "query.type"), (None, "query")] {
            let HttpError(e) = enum_error("query", name, msg).expect("an enum error");
            let body = serde_json::to_value(e.details()).unwrap();
            assert_eq!(e.status(), 422);
            assert_eq!(body[0]["location"], location);
            assert_eq!(
                body[0]["message"],
                "expected value to be one of TERMS, PRIVACY"
            );
            assert_eq!(body[0]["value"], "bogus");
            assert_eq!(body[0]["code"], "ENUM");
        }
        assert!(enum_error("path", Some("x"), "invalid digit found in string").is_none());
    }

    #[tokio::test]
    async fn json_data_error_is_422() {
        let app = app();
        let (status, h, body) =
            json_of(call(&app, json_req("POST", "/v1/echo", r#"{"name": 5}"#)).await).await;
        assert_eq!(status, 422);
        assert_eq!(h["content-type"], "application/problem+json");
        assert_eq!(body["code"], "VALIDATION_FAILED");
        assert_eq!(body["errors"][0]["location"], "body");
        assert_eq!(body["errors"][0]["code"], "TYPE");
        let (status, _, body) = json_of(call(&app, json_req("POST", "/v1/echo", "{}")).await).await;
        assert_eq!(
            (status.as_u16(), &body["code"]),
            (422, &"VALIDATION_FAILED".into())
        );
        let (status, _, body) =
            json_of(call(&app, json_req("POST", "/v1/echo", r#"{"name":"a"}"#)).await).await;
        assert_eq!((status.as_u16(), &body["name"]), (200, &"a".into()));
    }

    #[tokio::test]
    async fn json_transport_codes() {
        let app = app();
        let (status, _, body) =
            json_of(call(&app, json_req("POST", "/v1/echo", "{not json")).await).await;
        assert_eq!(status, 400);
        assert_eq!(body["code"], "BAD_REQUEST");

        let req = axum::http::Request::builder()
            .method("POST")
            .uri("/v1/echo")
            .header("content-type", "text/plain")
            .body(axum::body::Body::from(r#"{"name":"a"}"#))
            .unwrap();
        let (status, _, body) = json_of(call(&app, req).await).await;
        assert_eq!(status, 415);
        assert_eq!(body["code"], "UNSUPPORTED_MEDIA_TYPE");

        // The test settings limit the body to 1 KiB.
        let big = format!(r#"{{"name":"{}"}}"#, "x".repeat(2048));
        let (status, _, body) = json_of(call(&app, json_req("POST", "/v1/echo", &big)).await).await;
        assert_eq!(status, 413);
        assert_eq!(body["code"], "PAYLOAD_TOO_LARGE");
    }

    #[tokio::test]
    async fn valid_extractor_422_body() {
        let app = app();
        let (status, h, body) = json_of(
            call(
                &app,
                json_req("POST", "/v1/valid", r#"{"firstName":"","age":0}"#),
            )
            .await,
        )
        .await;
        assert_eq!(status, 422);
        assert_eq!(h["content-type"], "application/problem+json");
        assert_eq!(body["code"], "VALIDATION_FAILED");
        assert_eq!(body["title"], "Unprocessable Entity");
        assert_eq!(
            body["errors"],
            serde_json::json!([
                {"code": "RANGE", "location": "body.age", "message": "expected number between 1 and 150"},
                {"code": "LENGTH", "location": "body.firstName", "message": "expected length between 1 and 5"},
            ])
        );
        let (status, _, body) = json_of(
            call(
                &app,
                json_req("POST", "/v1/valid", r#"{"firstName":"Ann","age":30}"#),
            )
            .await,
        )
        .await;
        assert_eq!((status.as_u16(), &body["firstName"]), (200, &"Ann".into()));

        // a body that does not deserialise is refused before the rules, with its rule code
        let (status, _, body) =
            json_of(call(&app, json_req("POST", "/v1/valid", r#"{"age":30}"#)).await).await;
        assert_eq!(status, 422);
        assert_eq!(body["errors"][0]["code"], "REQUIRED");

        let (status, _, body) = json_of(call(&app, get_req("/v1/vq?first=0")).await).await;
        assert_eq!(status, 422);
        assert_eq!(body["errors"][0]["location"], "query.first");
        assert_eq!(body["errors"][0]["code"], "RANGE");
        let (status, _, _) = json_of(call(&app, get_req("/v1/vq?first=5")).await).await;
        assert_eq!(status, 200);

        let (status, _, body) = json_of(call(&app, get_req("/v1/vp/nope")).await).await;
        assert_eq!(status, 422);
        assert_eq!(
            body["errors"][0],
            serde_json::json!({"code": "UUID", "location": "path.id", "message": "expected string to be RFC 9562 UUID"})
        );
        let id = rb_kernel_core::ids::new_string();
        let (status, _, _) = json_of(call(&app, get_req(&format!("/v1/vp/{id}"))).await).await;
        assert_eq!(status, 200);
    }

    #[tokio::test]
    async fn query_and_path_are_422() {
        let app = app();
        for (path, loc) in [
            ("/v1/q?n=abc", "query"),
            ("/v1/q", "query"),
            ("/v1/p/notanumber", "path"),
        ] {
            let (status, _, body) = json_of(call(&app, get_req(path)).await).await;
            assert_eq!(status, 422, "{path}");
            assert_eq!(body["code"], "VALIDATION_FAILED", "{path}");
            assert_eq!(body["errors"][0]["location"], loc, "{path}");
        }
        let (status, _, body) = json_of(call(&app, get_req("/v1/p/7")).await).await;
        assert_eq!((status.as_u16(), &body["id"]), (200, &7.into()));
    }
}
