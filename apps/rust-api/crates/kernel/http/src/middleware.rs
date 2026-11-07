//! The middleware of every request, the Go `apps/api/middleware` (ENG-599): access log, request
//! deadline, panic catch, CORS, and the 404 / 405 fallbacks. The order is set in
//! [`router::build`](crate::router::build).

use std::any::Any;
use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::extract::{MatchedPath, Request, State};
use axum::http::{HeaderName, HeaderValue, Method, StatusCode, header};
use axum::middleware::Next;
use axum::response::Response;
use rb_kernel_core::{AppError, codes};
use tower_http::cors::{AllowOrigin, CorsLayer};

use crate::context::{HEADER_REQUEST_ID, RequestContext};
use crate::error::{problem_response, quiet_problem_response};

/// The probes the access log skips.
const PROBES: [&str; 2] = ["/healthz", "/readyz"];

/// One line per request, the probes skipped (Go `middleware.AccessLog`): a 503 (a request past its
/// deadline or a dependency down) at WARN, any other 5xx at ERROR, the rest at INFO.
pub(crate) async fn access_log(req: Request, next: Next) -> Response {
    let start = Instant::now();
    let method = req.method().clone();
    let uri_path = req.uri().path().to_owned();
    let path = req
        .extensions()
        .get::<MatchedPath>()
        .map_or_else(String::new, |p| p.as_str().to_owned());
    let ctx = req
        .extensions()
        .get::<RequestContext>()
        .cloned()
        .unwrap_or_default();

    let res = next.run(req).await;

    if PROBES.contains(&uri_path.as_str()) {
        return res;
    }
    let status = res.status().as_u16();
    let duration_ms = start.elapsed().as_secs_f64() * 1000.0;
    macro_rules! line {
        ($level:ident) => {
            tracing::$level!(
                method = %method,
                path = %path,
                status,
                duration_ms,
                request_id = %ctx.request_id,
                ip = %ctx.client.ip,
                "request"
            )
        };
    }
    match status {
        503 => line!(warn),
        500.. => line!(error),
        _ => line!(info),
    }
    res
}

/// The deadline settings: `REQUEST_TIMEOUT_MS` and the paths without a deadline.
#[derive(Debug, Clone)]
pub(crate) struct TimeoutSettings {
    pub(crate) timeout: Duration,
    pub(crate) skip: Arc<[String]>,
}

/// Bounds every operation by `REQUEST_TIMEOUT_MS` (ENG-575, ENG-599, Go `middleware.RequestTimeout`):
/// past it the handler is dropped and the request answers 503 `TEMPORARILY_UNAVAILABLE`, logged at
/// WARN with its route. Paths equal to or below one of `skip` (the realtime socket, the provider
/// webhooks) have no deadline; a zero timeout sets none.
pub(crate) async fn request_timeout(
    State(settings): State<TimeoutSettings>,
    req: Request,
    next: Next,
) -> Response {
    if settings.timeout.is_zero() || skipped(req.uri().path(), &settings.skip) {
        return next.run(req).await;
    }
    let route = req
        .extensions()
        .get::<MatchedPath>()
        .map_or_else(|| req.uri().path().to_owned(), |p| p.as_str().to_owned());
    let request_id = req
        .extensions()
        .get::<RequestContext>()
        .map(|c| c.request_id.clone())
        .unwrap_or_default();
    match tokio::time::timeout(settings.timeout, next.run(req)).await {
        Ok(res) => res,
        Err(_) => {
            tracing::warn!(route = %route, request_id = %request_id, "request timed out");
            quiet_problem_response(&AppError::new(
                503,
                codes::TEMPORARILY_UNAVAILABLE,
                "request timed out",
            ))
        }
    }
}

/// A path equal to one of `prefixes` or below it (Go `skipped`).
pub(crate) fn skipped(path: &str, prefixes: &[String]) -> bool {
    prefixes.iter().any(|p| {
        let p = p.trim_end_matches('/');
        path == p
            || path
                .strip_prefix(p)
                .is_some_and(|rest| rest.starts_with('/'))
    })
}

/// A panic answers 500 `INTERNAL` (Go `middleware.Recover`); the request-context middleware logs it
/// with the request id.
pub(crate) fn panic_response(panic: Box<dyn Any + Send + 'static>) -> Response {
    let msg = panic
        .downcast_ref::<String>()
        .map(String::as_str)
        .or_else(|| panic.downcast_ref::<&str>().copied())
        .unwrap_or("panic");
    problem_response(&AppError::internal(format!("panic: {msg}")))
}

/// The request headers a browser or mobile client may send (Go `allowedRequestHeaders`).
const ALLOWED_REQUEST_HEADERS: [&str; 8] = [
    "authorization",
    "content-type",
    "accept",
    "accept-language",
    HEADER_REQUEST_ID,
    "x-device-id",
    "x-platform",
    "x-app-version",
];

/// CORS of `CORS_ALLOWED_ORIGINS` (Go `middleware.CORS`): exact origins (trailing `/` trimmed) with
/// credentials, `X-Request-Id` and `Retry-After` exposed, preflight with the Go methods, headers
/// and a 600 s max age. `None` when no origin is allowed (no CORS headers at all, as Go).
pub(crate) fn cors(origins: &[String]) -> Option<CorsLayer> {
    let origins: Vec<HeaderValue> = origins
        .iter()
        .map(|o| o.trim().trim_end_matches('/'))
        .filter(|o| !o.is_empty())
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();
    if origins.is_empty() {
        return None;
    }
    Some(
        CorsLayer::new()
            .allow_origin(AllowOrigin::list(origins))
            .allow_credentials(true)
            .expose_headers([
                HeaderName::from_static(HEADER_REQUEST_ID),
                header::RETRY_AFTER,
            ])
            .allow_methods([
                Method::GET,
                Method::POST,
                Method::PUT,
                Method::PATCH,
                Method::DELETE,
                Method::OPTIONS,
            ])
            .allow_headers(ALLOWED_REQUEST_HEADERS.map(HeaderName::from_static))
            .max_age(Duration::from_secs(600)),
    )
}

/// 404 `NOT_FOUND` "no such route" (Go `NoRoute`).
pub(crate) async fn not_found() -> Response {
    problem_response(&AppError::not_found("no such route"))
}

/// 405 `METHOD_NOT_ALLOWED` (Go `NoMethod`).
pub(crate) async fn method_not_allowed() -> Response {
    problem_response(&AppError::new(
        StatusCode::METHOD_NOT_ALLOWED.as_u16(),
        codes::METHOD_NOT_ALLOWED,
        "",
    ))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: CORS allows only the listed origins with credentials; preflight sends the Go methods, headers and max age"]
    fn cors_like_go() {}

    #[test]
    #[ignore = "test ticket: a handler past REQUEST_TIMEOUT_MS answers 503 TEMPORARILY_UNAVAILABLE; /v1/realtime and /v1/webhooks/* have no deadline"]
    fn request_deadline() {}

    #[test]
    #[ignore = "test ticket: a panicking handler answers 500 INTERNAL problem with the request id"]
    fn panic_is_500() {}

    #[test]
    #[ignore = "test ticket: unknown route 404 NOT_FOUND, wrong method 405 METHOD_NOT_ALLOWED, both problems"]
    fn fallbacks() {}

    #[test]
    #[ignore = "test ticket: the access log skips the probes and logs 503 at WARN, other 5xx at ERROR"]
    fn access_log_levels() {}
}
