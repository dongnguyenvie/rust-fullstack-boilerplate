//! `rb_infra_realtime`: the WebSocket hub (RB-1 Design: own code over `rb_infra_pubsub`; Go
//! `component/realtime`; ENG-36..38).
//!
//! One endpoint (`GET /v1/realtime`, mounted by the realtime module) pushes events to signed-in
//! members. Every text frame is a JSON envelope `{ "type", "data" }` ([`Envelope`]). A member's
//! sockets receive what is sent to the member ([`Sender::send_to_user`]) and to the rooms the
//! member joined ([`Sender::send_to_room`], [`Sender::join`]). Fan-out, join / leave and close
//! requests travel through pub/sub on the topics `realtime:user:<id>` and `realtime:room:<room>`
//! with the Go frame shapes, so a member connected to any API process (Go or Rust, on a shared
//! `PUBSUB_DRIVER`) gets the event.
//!
//! Close codes ([`close_code`], ENG-37): 1001 on shutdown, 4001 when the session behind the
//! socket ended (sign-out, revocation, ban, suspension, expired token; re-checked on every ping
//! through [`SessionCheck`]), 4008 when the client is too slow and missed an event, 4029 above
//! the per-member socket cap.
//!
//! Wiring: build a [`Hub`] from the pub/sub component and [`HubConfig`], hand it to modules as
//! `Arc<dyn Sender>` / `Arc<dyn Closer>`, plug the auth module's [`SessionCheck`] with
//! [`Hub::set_session_check`], serve upgrades with [`Hub::upgrade`] (see [`upgrade`] for the
//! subprotocol token), and call [`Hub::close`] with the shutdown budget.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};

mod hub;
pub mod upgrade;

pub use hub::{Hub, HubConfig, Member};

/// Subprotocol the hub selects when the client offers it (browsers offer it beside their token,
/// see [`upgrade::TOKEN_PROTOCOL_PREFIX`]); same as Go, so `core/api/realtime.ts` is unchanged.
pub const SUBPROTOCOL: &str = "app.realtime.v1";

/// Default cap of open sockets per member on one process (`REALTIME_MAX_SOCKETS_PER_MEMBER`).
pub const DEFAULT_MAX_SOCKETS_PER_MEMBER: usize = 10;

/// WebSocket close codes the hub sends (ENG-37; application range 4000..4999).
pub mod close_code {
    /// Normal closure (the client left).
    pub const NORMAL: u16 = 1000;
    /// Going away: the server shuts down; the client reconnects.
    pub const GOING_AWAY: u16 = 1001;
    /// Internal error (subscribe failed).
    pub const INTERNAL: u16 = 1011;
    /// Sign-out, revocation, ban, suspension or an expired token: the client refreshes its token
    /// or signs out; it never reconnects blindly.
    pub const SESSION_ENDED: u16 = 4001;
    /// The client did not keep up and missed events: reconnect and refetch.
    pub const TOO_SLOW: u16 = 4008;
    /// The member already has the maximum number of sockets open.
    pub const TOO_MANY_SOCKETS: u16 = 4029;
}

/// Realtime failure.
#[derive(Debug, thiserror::Error)]
pub enum RealtimeError {
    /// The payload could not be encoded as JSON.
    #[error("realtime: encode: {0}")]
    Encode(#[from] serde_json::Error),
    /// The pub/sub component failed.
    #[error("realtime: {0}")]
    PubSub(#[from] rb_infra_pubsub::PubSubError),
    /// [`Hub::close`] ran out of budget; the sockets left were cut.
    #[error("realtime: {0} socket(s) cut at the shutdown deadline")]
    ShutdownTimeout(usize),
}

pub type Result<T> = std::result::Result<T, RealtimeError>;

/// One frame sent to a client: `type` names the event (e.g. `match.created`); the payload shapes
/// are documented as OpenAPI components by the modules that send them.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Envelope {
    #[serde(rename = "type")]
    pub kind: String,
    pub data: serde_json::Value,
}

impl Envelope {
    /// Encodes `data` under `kind`.
    pub fn new(kind: impl Into<String>, data: &impl Serialize) -> Result<Self> {
        Ok(Self {
            kind: kind.into(),
            data: serde_json::to_value(data)?,
        })
    }
}

/// What modules use to push events.
// async_trait on a `Result`-returning trait trips this lint (false positive).
#[allow(clippy::double_must_use)]
#[async_trait]
pub trait Sender: Send + Sync {
    /// Delivers to every open socket of the member, on every process.
    async fn send_to_user(&self, user_id: &str, envelope: &Envelope) -> Result<()>;
    /// Delivers to every socket that joined `room`, on every process.
    async fn send_to_room(&self, room: &str, envelope: &Envelope) -> Result<()>;
    /// Adds the member's current sockets (on every process) to `room`.
    async fn join(&self, user_id: &str, room: &str) -> Result<()>;
    /// Removes the member's sockets from `room`.
    async fn leave(&self, user_id: &str, room: &str) -> Result<()>;
}

/// Ends the sockets of a member (ENG-37), on every process.
#[allow(clippy::double_must_use)]
#[async_trait]
pub trait Closer: Send + Sync {
    /// Closes every socket of the member with `code` ([`close_code::SESSION_ENDED`] on sign-out,
    /// revocation, ban or suspension).
    async fn close_user(&self, user_id: &str, code: u16, reason: &str) -> Result<()>;
    /// Closes only the sockets of one session (sign-out of one device).
    async fn close_session(
        &self,
        user_id: &str,
        session_id: &str,
        code: u16,
        reason: &str,
    ) -> Result<()>;
}

/// Re-checks the session behind a socket's access token on every ping (ENG-37); the auth module
/// answers it. `false` closes the socket with [`close_code::SESSION_ENDED`].
#[async_trait]
pub trait SessionCheck: Send + Sync {
    async fn still_valid(&self, token: &str) -> bool;
}

/// What travels on pub/sub (same JSON as Go `component/realtime` frame): an envelope for the
/// clients, or a join / leave / close instruction for the sockets of a member.
#[derive(Debug, Default, Serialize, Deserialize)]
pub(crate) struct Frame {
    #[serde(rename = "e", default, skip_serializing_if = "Option::is_none")]
    pub envelope: Option<Envelope>,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub join: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub leave: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub close: Option<CloseRequest>,
    /// With `close`: limits it to the sockets of this session.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub session: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct CloseRequest {
    pub code: u16,
    pub reason: String,
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: Envelope serialises as { type, data } exactly like Go"]
    fn envelope_json_shape() {}
    #[test]
    #[ignore = "test ticket: Frame JSON round-trips with the Go frame (e, join, leave, close, session)"]
    fn frame_json_matches_go() {}
}
