//! [`RequestContext`]: the request id and the client of a request, the Go `middleware.RequestContext`
//! and `common/reqctx`. Handlers take it as an extractor; use cases receive the plain values.

use std::convert::Infallible;
use std::net::{IpAddr, SocketAddr};

use axum::extract::{ConnectInfo, FromRequestParts, Request, State};
use axum::http::request::Parts;
use axum::http::{HeaderMap, HeaderValue, header};
use axum::middleware::Next;
use axum::response::Response;

use crate::error::{ProblemBody, body_response};

/// Carries the request id in and out (ENG-599).
pub const HEADER_REQUEST_ID: &str = "x-request-id";

/// Who sent the request.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Client {
    /// The address `TRUST_PROXY_HOPS` entries from the right of `X-Forwarded-For`, else the peer.
    pub ip: String,
    /// `User-Agent`, empty when absent.
    pub user_agent: String,
}

/// Per-request values set by [`request_context`]. The signed-in member or admin is not here: the
/// auth module plan adds its own extractors (`CurrentMember`, `CurrentAdmin`).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RequestContext {
    /// The incoming `X-Request-Id` when well formed, else a new UUID v7.
    pub request_id: String,
    /// The client.
    pub client: Client,
}

impl<S: Send + Sync> FromRequestParts<S> for RequestContext {
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        Ok(parts
            .extensions
            .get::<RequestContext>()
            .cloned()
            .unwrap_or_default())
    }
}

/// The middleware state: how many proxies to trust.
#[derive(Debug, Clone, Copy)]
pub(crate) struct ContextSettings {
    pub(crate) trust_proxy_hops: u32,
}

/// Outermost middleware: sets the [`RequestContext`], echoes `X-Request-Id`, renders every problem
/// body with its `requestId` and logs a 5xx with its cause (Go `problem.From`).
pub(crate) async fn request_context(
    State(settings): State<ContextSettings>,
    mut req: Request,
    next: Next,
) -> Response {
    let headers = req.headers();
    let request_id = headers
        .get(HEADER_REQUEST_ID)
        .and_then(|v| v.to_str().ok())
        .filter(|id| valid_request_id(id))
        .map_or_else(rb_kernel_core::ids::new_string, str::to_owned);
    let peer = req
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|ConnectInfo(addr)| addr.ip().to_string())
        .unwrap_or_default();
    let client = Client {
        ip: client_ip(&peer, forwarded_for(headers), settings.trust_proxy_hops),
        user_agent: header_str(headers, header::USER_AGENT.as_str()).to_owned(),
    };
    let ctx = RequestContext { request_id, client };
    req.extensions_mut().insert(ctx.clone());

    let mut res = next.run(req).await;

    if let Some(ProblemBody { mut problem, log }) = res.extensions_mut().remove::<ProblemBody>() {
        if let Some(line) = log {
            tracing::error!(request_id = %ctx.request_id, err = %line, "request failed");
        }
        problem.request_id = Some(ctx.request_id.clone());
        let headers = std::mem::take(res.headers_mut());
        let mut rendered = body_response(&problem);
        for (name, value) in &headers {
            if name != header::CONTENT_LENGTH {
                rendered.headers_mut().insert(name, value.clone());
            }
        }
        res = rendered;
    }
    if let Ok(value) = HeaderValue::from_str(&ctx.request_id) {
        res.headers_mut().insert(HEADER_REQUEST_ID, value);
    }
    res
}

/// `^[A-Za-z0-9._-]{1,128}$`, the Go `validRequestID`.
pub(crate) fn valid_request_id(id: &str) -> bool {
    (1..=128).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

/// The address `hops` entries from the right of `X-Forwarded-For` (hops 0 or no header: the
/// peer), the Go `middleware.ClientIP`. Never trust more hops than there are proxies.
pub fn client_ip(peer: &str, forwarded_for: &str, hops: u32) -> String {
    if hops == 0 || forwarded_for.is_empty() {
        return peer.to_owned();
    }
    let parts: Vec<&str> = forwarded_for.split(',').collect();
    let i = parts.len().saturating_sub(hops as usize);
    let ip = parts.get(i).map_or("", |p| p.trim());
    if ip.parse::<IpAddr>().is_ok() {
        ip.to_owned()
    } else {
        peer.to_owned()
    }
}

fn forwarded_for(headers: &HeaderMap) -> &str {
    header_str(headers, "x-forwarded-for")
}

fn header_str<'a>(headers: &'a HeaderMap, name: &str) -> &'a str {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: a well-formed X-Request-Id is kept and echoed, a malformed one replaced by a UUID v7"]
    fn request_id_kept_or_new() {}

    #[test]
    #[ignore = "test ticket: client_ip reads TRUST_PROXY_HOPS from the right of X-Forwarded-For like Go ClientIP"]
    fn client_ip_hops() {}

    #[test]
    #[ignore = "test ticket: every problem body gets the requestId of the X-Request-Id header"]
    fn problem_gets_request_id() {}
}
