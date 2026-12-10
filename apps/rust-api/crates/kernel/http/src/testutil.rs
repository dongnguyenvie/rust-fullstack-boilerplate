//! Helpers of the unit tests: a small module router, the app built from it, and request helpers.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, Response, StatusCode};
use axum::routing::{get, post};
use rb_kernel_core::{AppError, FieldError};
use serde::Deserialize;
use serde_json::Value;
use tower::ServiceExt;
use validator::Validate;

use crate::router::{HttpSettings, ModuleRouter, build, no_deadline_paths};
use crate::{HttpError, Json, OpenApiRouter, Path, Query, Readiness, Valid};

#[derive(Debug, Deserialize)]
pub(crate) struct Echo {
    pub(crate) name: String,
}

#[derive(Debug, Deserialize)]
pub(crate) struct Num {
    pub(crate) n: u32,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Person {
    #[validate(length(min = 1, max = 5))]
    pub(crate) first_name: String,
    #[validate(range(min = 1, max = 150))]
    pub(crate) age: u8,
}

#[derive(Debug, Deserialize, Validate)]
pub(crate) struct Page {
    #[validate(range(min = 1, max = 50))]
    pub(crate) first: i64,
}

#[derive(Debug, Deserialize, Validate)]
pub(crate) struct ById {
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    pub(crate) id: String,
}

/// The module router the tests serve (mounted under `/v1`).
pub(crate) fn module() -> ModuleRouter {
    OpenApiRouter::new()
        .route("/ping", get(|| async { "pong" }))
        .route(
            "/echo",
            post(|Json(e): Json<Echo>| async move { Json(serde_json::json!({ "name": e.name })) }),
        )
        .route(
            "/valid",
            post(|Valid(Json(p)): Valid<Json<Person>>| async move {
                Json(serde_json::json!({ "firstName": p.first_name, "age": p.age }))
            }),
        )
        .route(
            "/vq",
            get(|Valid(Query(q)): Valid<Query<Page>>| async move {
                Json(serde_json::json!({ "first": q.first }))
            }),
        )
        .route(
            "/vp/{id}",
            get(|Valid(Path(p)): Valid<Path<ById>>| async move {
                Json(serde_json::json!({ "id": p.id }))
            }),
        )
        .route(
            "/q",
            get(|Query(q): Query<Num>| async move { Json(serde_json::json!({ "n": q.n })) }),
        )
        .route(
            "/p/{id}",
            get(|Path(id): Path<u32>| async move { Json(serde_json::json!({ "id": id })) }),
        )
        .route(
            "/boom",
            get(|| async {
                if true {
                    panic!("kaboom");
                }
                "unreachable"
            }),
        )
        .route(
            "/fail",
            get(|| async {
                Err::<&'static str, _>(HttpError(
                    AppError::internal("secret database detail")
                        .with_details([FieldError::new("x", "y")]),
                ))
            }),
        )
        .route(
            "/slow",
            get(|| async {
                tokio::time::sleep(Duration::from_secs(10)).await;
                "late"
            }),
        )
        .route(
            "/realtime/slow",
            get(|| async {
                tokio::time::sleep(Duration::from_millis(200)).await;
                "late"
            }),
        )
}

pub(crate) fn settings() -> HttpSettings {
    HttpSettings {
        cors_allowed_origins: vec!["https://app.example.com/".to_owned()],
        trust_proxy_hops: 0,
        request_timeout: Duration::from_secs(5),
        no_deadline: no_deadline_paths(),
        body_limit: 1024,
        serve_contract: true,
    }
}

pub(crate) fn app_with(settings: &HttpSettings, readiness: &Readiness) -> Router {
    build(settings, vec![module()], readiness).0
}

pub(crate) fn app() -> Router {
    app_with(&settings(), &Readiness::default())
}

pub(crate) async fn call(app: &Router, req: Request<Body>) -> Response<Body> {
    app.clone().oneshot(req).await.expect("infallible")
}

pub(crate) fn get_req(path: &str) -> Request<Body> {
    Request::builder().uri(path).body(Body::empty()).unwrap()
}

pub(crate) fn json_req(method: &str, path: &str, body: &str) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json")
        .body(Body::from(body.to_owned()))
        .unwrap()
}

pub(crate) async fn json_of(res: Response<Body>) -> (StatusCode, axum::http::HeaderMap, Value) {
    let (parts, body) = res.into_parts();
    let bytes = axum::body::to_bytes(body, usize::MAX).await.unwrap();
    let v = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (parts.status, parts.headers, v)
}

/// Collects tracing output of the current thread while the guard lives.
#[derive(Clone, Default)]
pub(crate) struct LogBuf(pub(crate) Arc<Mutex<Vec<u8>>>);

impl std::io::Write for LogBuf {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

impl<'a> tracing_subscriber::fmt::MakeWriter<'a> for LogBuf {
    type Writer = LogBuf;
    fn make_writer(&'a self) -> Self::Writer {
        self.clone()
    }
}

impl LogBuf {
    pub(crate) fn text(&self) -> String {
        String::from_utf8_lossy(&self.0.lock().unwrap()).into_owned()
    }
}

pub(crate) fn capture_logs() -> (LogBuf, tracing::subscriber::DefaultGuard) {
    let buf = LogBuf::default();
    let sub = tracing_subscriber::fmt()
        .with_writer(buf.clone())
        .with_ansi(false)
        .with_max_level(tracing::Level::TRACE)
        .finish();
    (buf, tracing::subscriber::set_default(sub))
}
