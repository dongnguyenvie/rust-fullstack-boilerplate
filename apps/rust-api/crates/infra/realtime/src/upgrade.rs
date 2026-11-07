//! The axum upgrade helper and the subprotocol token (Go `module/realtime` routes and biz).
//!
//! A browser cannot set headers on a WebSocket, so it offers its access token as a subprotocol:
//! `Sec-WebSocket-Protocol: app.realtime.v1, bearer.<access token>` (ENG-37: never the query
//! string). The route runs [`move_protocol_token`] before the member guard, so the guard reads a
//! plain `Authorization: Bearer` header; the hub then selects [`crate::SUBPROTOCOL`], so the token
//! is never echoed back.
//!
//! ```ignore
//! async fn realtime(ws: WebSocketUpgrade, headers: HeaderMap, member: AuthMember) -> Response {
//!     hub.upgrade(ws, &headers, Member { user_id, session_id, token: bearer_token(&headers) })
//! }
//! ```

use std::sync::Arc;

use axum::extract::ws::WebSocketUpgrade;
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};

use crate::{Hub, Member, SUBPROTOCOL};

/// Marks the access token offered as a subprotocol (`bearer.<access token>`).
pub const TOKEN_PROTOCOL_PREFIX: &str = "bearer.";

/// The access token offered in `Sec-WebSocket-Protocol`, if any.
pub fn token_from_protocols(headers: &HeaderMap) -> Option<String> {
    headers
        .get_all(header::SEC_WEBSOCKET_PROTOCOL)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .filter_map(|p| p.trim().strip_prefix(TOKEN_PROTOCOL_PREFIX))
        .find(|t| !t.is_empty())
        .map(str::to_owned)
}

/// Moves a token offered as a subprotocol into `Authorization: Bearer`, so the member guard reads
/// it; a request that has an `Authorization` header keeps it.
pub fn move_protocol_token(headers: &mut HeaderMap) {
    if headers.contains_key(header::AUTHORIZATION) {
        return;
    }
    if let Some(token) = token_from_protocols(headers)
        && let Ok(v) = HeaderValue::from_str(&format!("Bearer {token}"))
    {
        headers.insert(header::AUTHORIZATION, v);
    }
}

/// The bearer token of an authenticated upgrade request (for [`Member::token`]).
pub fn bearer_token(headers: &HeaderMap) -> Option<String> {
    const PREFIX: &str = "bearer ";
    let h = headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    if h.len() <= PREFIX.len() || !h[..PREFIX.len()].eq_ignore_ascii_case(PREFIX) {
        return None;
    }
    let t = h[PREFIX.len()..].trim();
    (!t.is_empty()).then(|| t.to_owned())
}

/// Lowercase host (with port) of an origin URL such as `https://app.example.com`.
pub(crate) fn origin_host(origin: &str) -> Option<String> {
    let (_, rest) = origin.split_once("://")?;
    let host = rest.split(['/', '?', '#']).next()?;
    (!host.is_empty()).then(|| host.to_ascii_lowercase())
}

impl Hub {
    /// `true` when a browser `Origin` may open a socket: no `Origin` (native clients), the API's
    /// own host, or a host of [`crate::HubConfig::allowed_origins`] (as Go's websocket.Accept).
    pub fn origin_allowed(&self, headers: &HeaderMap) -> bool {
        let Some(origin) = headers.get(header::ORIGIN) else {
            return true;
        };
        let Some(host) = origin.to_str().ok().and_then(origin_host) else {
            return false;
        };
        let own = headers
            .get(header::HOST)
            .and_then(|h| h.to_str().ok())
            .is_some_and(|h| h.eq_ignore_ascii_case(&host));
        own || self.origin_hosts.contains(&host)
    }

    /// Upgrades a member-authenticated request and serves the socket until the client leaves, its
    /// session ends or the hub closes: 403 for a foreign origin; a socket above the per-member cap
    /// or after [`Hub::close`] is accepted and closed with 4029 / 1001 so the client sees the code.
    pub fn upgrade(
        self: &Arc<Self>,
        ws: WebSocketUpgrade,
        headers: &HeaderMap,
        member: Member,
    ) -> Response {
        if !self.origin_allowed(headers) {
            return (StatusCode::FORBIDDEN, "origin not allowed").into_response();
        }
        let hub = self.clone();
        ws.protocols([SUBPROTOCOL])
            .on_failed_upgrade(|e| tracing::warn!(error = %e, "realtime: upgrade failed"))
            .on_upgrade(move |socket| hub.serve(socket, member))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: token_from_protocols reads bearer.<t> among app.realtime.v1, across header values"]
    fn token_from_protocols_cases() {}
    #[test]
    #[ignore = "test ticket: move_protocol_token sets Bearer only without an Authorization header"]
    fn move_protocol_token_keeps_existing_header() {}
    #[test]
    #[ignore = "test ticket: origin_allowed: none, own host, configured host, foreign host, null"]
    fn origin_rules() {}
    #[test]
    #[ignore = "test ticket: http: upgrade selects app.realtime.v1 and never echoes bearer.<t>"]
    fn upgrade_selects_subprotocol() {}
}
