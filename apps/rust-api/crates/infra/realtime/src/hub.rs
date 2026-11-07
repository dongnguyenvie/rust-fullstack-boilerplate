//! The hub: per-member socket sets on this process, routed through pub/sub (Go `Hub`).

use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard, RwLock};
use std::time::Duration;

use async_trait::async_trait;
use axum::extract::ws::{CloseFrame, Message, WebSocket};
use rb_infra_pubsub::{PubSub, Subscription};
use tokio::sync::{mpsc, watch};
use tokio::task::JoinHandle;
use tokio::time::{Instant, interval_at, timeout};

use crate::{
    CloseRequest, Closer, DEFAULT_MAX_SOCKETS_PER_MEMBER, Envelope, Frame, Result, Sender,
    SessionCheck, close_code,
};

const USER_TOPIC: &str = "realtime:user:";
const ROOM_TOPIC: &str = "realtime:room:";
/// Server ping period; the session is re-checked after each ping (ENG-37).
const PING_EVERY: Duration = Duration::from_secs(30);
/// Bound of one write (frame, ping) and of one session re-check.
const WRITE_TIMEOUT: Duration = Duration::from_secs(10);
/// How long a close waits for the client's close frame.
const CLOSE_WAIT: Duration = Duration::from_secs(5);
/// Outgoing frames buffered per socket; one more closes it with 4008 (slow reader).
const SEND_BUFFER: usize = 64;
/// Reason of the 1001 close frame on shutdown.
const GOING_AWAY_REASON: &str = "server shutting down";

/// Hub settings (from `rb_kernel_config`: `REALTIME_MAX_SOCKETS_PER_MEMBER`, `CORS_ALLOWED_ORIGINS`).
#[derive(Debug, Clone)]
pub struct HubConfig {
    /// Open sockets per member on this process; the next one closes with 4029. 0 = default.
    pub max_sockets_per_member: usize,
    /// Origins (full URLs) a browser may connect from, besides the API's own host.
    pub allowed_origins: Vec<String>,
}

impl Default for HubConfig {
    fn default() -> Self {
        Self {
            max_sockets_per_member: DEFAULT_MAX_SOCKETS_PER_MEMBER,
            allowed_origins: Vec::new(),
        }
    }
}

/// The authenticated member behind an upgrade request (the auth guard resolves it).
#[derive(Debug, Clone)]
pub struct Member {
    pub user_id: String,
    /// Session behind the token: [`Closer::close_session`] targets it.
    pub session_id: String,
    /// Access token, re-checked on every ping through [`SessionCheck`]; `None` skips the check.
    pub token: Option<String>,
}

/// What a socket's serve loop is asked to do; it only moves forward (Run → Kick | Away → Cut).
#[derive(Debug, Clone, PartialEq, Eq)]
enum Signal {
    Run,
    /// Close with this code (session ended, too slow); the first one wins.
    Kick(CloseRequest),
    /// Shutdown: close with 1001 and wait for the client's close frame.
    Away,
    /// Shutdown deadline: drop the socket now.
    Cut,
}

type Ctl = Arc<watch::Sender<Signal>>;

fn kick(ctl: &Ctl, req: CloseRequest) {
    ctl.send_if_modified(|s| {
        if *s == Signal::Run {
            *s = Signal::Kick(req);
            true
        } else {
            false
        }
    });
}

struct Entry {
    user_id: String,
    ctl: Ctl,
}

#[derive(Default)]
struct State {
    conns: HashMap<u64, Entry>,
    next_id: u64,
    closed: bool,
}

/// The WebSocket [`Sender`] and [`Closer`]: serves sockets and routes frames through pub/sub.
pub struct Hub {
    pub(crate) ps: Arc<dyn PubSub>,
    /// Allowed origin hosts, lowercase.
    pub(crate) origin_hosts: Vec<String>,
    max_per_member: usize,
    check: RwLock<Option<Arc<dyn SessionCheck>>>,
    state: Mutex<State>,
    /// Open sockets, for [`Hub::close`].
    live: watch::Sender<usize>,
}

enum Added {
    Ok(u64, Ctl),
    Closed,
    Full,
}

impl Hub {
    pub fn new(ps: Arc<dyn PubSub>, cfg: HubConfig) -> Arc<Self> {
        let origin_hosts = cfg
            .allowed_origins
            .iter()
            .filter_map(|o| crate::upgrade::origin_host(o))
            .collect();
        Arc::new(Self {
            ps,
            origin_hosts,
            max_per_member: if cfg.max_sockets_per_member == 0 {
                DEFAULT_MAX_SOCKETS_PER_MEMBER
            } else {
                cfg.max_sockets_per_member
            },
            check: RwLock::new(None),
            state: Mutex::new(State::default()),
            live: watch::channel(0).0,
        })
    }

    /// Plugs the session re-check run after every ping (the auth module answers it).
    pub fn set_session_check(&self, check: Arc<dyn SessionCheck>) {
        if let Ok(mut c) = self.check.write() {
            *c = Some(check);
        }
    }

    /// Open sockets on this process.
    pub fn open_sockets(&self) -> usize {
        *self.live.borrow()
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        // A panic while holding the lock leaves the map consistent (plain inserts / removes).
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    async fn publish(&self, topic: String, frame: &Frame) -> Result<()> {
        let raw = serde_json::to_vec(frame)?;
        Ok(self.ps.publish(&topic, &raw).await?)
    }

    /// Refuses new sockets, closes every socket with 1001 and waits up to `budget` for their close
    /// handshakes; the sockets left are then cut and [`crate::RealtimeError::ShutdownTimeout`] is
    /// returned. A second call does nothing.
    pub async fn close(&self, budget: Duration) -> Result<()> {
        let ctls: Vec<Ctl> = {
            let mut s = self.lock();
            if s.closed {
                return Ok(());
            }
            s.closed = true;
            s.conns.values().map(|e| e.ctl.clone()).collect()
        };
        for ctl in &ctls {
            ctl.send_if_modified(|s| {
                if *s == Signal::Run {
                    *s = Signal::Away;
                    true
                } else {
                    false
                }
            });
        }
        let mut live = self.live.subscribe();
        if timeout(budget, live.wait_for(|n| *n == 0)).await.is_ok() {
            return Ok(());
        }
        let left = self.open_sockets();
        for ctl in &ctls {
            ctl.send_replace(Signal::Cut);
        }
        tracing::warn!(
            sockets = left,
            "realtime: sockets cut at the shutdown deadline"
        );
        Err(crate::RealtimeError::ShutdownTimeout(left))
    }

    fn add(&self, user_id: &str) -> Added {
        let mut s = self.lock();
        if s.closed {
            return Added::Closed;
        }
        if s.conns.values().filter(|e| e.user_id == user_id).count() >= self.max_per_member {
            return Added::Full;
        }
        let id = s.next_id;
        s.next_id += 1;
        let ctl: Ctl = Arc::new(watch::channel(Signal::Run).0);
        s.conns.insert(
            id,
            Entry {
                user_id: user_id.to_owned(),
                ctl: ctl.clone(),
            },
        );
        self.live.send_modify(|n| *n += 1);
        Added::Ok(id, ctl)
    }

    fn remove(&self, id: u64) {
        let mut s = self.lock();
        if s.conns.remove(&id).is_some() {
            self.live.send_modify(|n| *n = n.saturating_sub(1));
        }
    }

    async fn still_valid(&self, token: Option<&str>) -> bool {
        let Some(token) = token.filter(|t| !t.is_empty()) else {
            return true;
        };
        let check = self.check.read().ok().and_then(|c| c.clone());
        let Some(check) = check else { return true };
        match timeout(WRITE_TIMEOUT, check.still_valid(token)).await {
            Ok(valid) => valid,
            // A slow check keeps the socket; the next ping asks again.
            Err(_) => {
                tracing::warn!("realtime: session re-check timed out");
                true
            }
        }
    }

    /// Serves one upgraded socket until the client leaves, its session ends or the hub closes.
    pub(crate) async fn serve(self: Arc<Self>, mut socket: WebSocket, member: Member) {
        let (id, ctl) = match self.add(&member.user_id) {
            Added::Ok(id, ctl) => (id, ctl),
            Added::Closed => {
                close_socket(&mut socket, close_code::GOING_AWAY, GOING_AWAY_REASON, None).await;
                return;
            }
            Added::Full => {
                let reason = "too many sockets";
                close_socket(&mut socket, close_code::TOO_MANY_SOCKETS, reason, None).await;
                return;
            }
        };
        let _registered = Registered {
            hub: self.clone(),
            id,
        };
        let mut ctl_rx = ctl.subscribe();
        let sub = match self
            .ps
            .subscribe(&format!("{USER_TOPIC}{}", member.user_id))
            .await
        {
            Ok(sub) => sub,
            Err(e) => {
                tracing::warn!(error = %e, "realtime: subscribe failed");
                let reason = "subscribe failed";
                close_socket(&mut socket, close_code::INTERNAL, reason, Some(&mut ctl_rx)).await;
                return;
            }
        };
        let (out, mut out_rx) = mpsc::channel::<String>(SEND_BUFFER);
        let conn = Arc::new(Conn {
            ps: self.ps.clone(),
            session_id: member.session_id.clone(),
            ctl,
            out,
            rooms: Mutex::new(HashMap::new()),
        });
        let user_pump = tokio::spawn(user_pump(conn.clone(), sub));

        let mut ping = interval_at(Instant::now() + PING_EVERY, PING_EVERY);
        // A ping without a pong by the next tick means the peer is gone.
        let mut awaiting_pong = false;
        loop {
            tokio::select! {
                _ = ctl_rx.changed() => {
                    let signal = ctl_rx.borrow_and_update().clone();
                    match signal {
                        Signal::Run => {}
                        Signal::Kick(req) => {
                            close_socket(&mut socket, req.code, &req.reason, Some(&mut ctl_rx)).await;
                            break;
                        }
                        Signal::Away => {
                            let (code, reason) = (close_code::GOING_AWAY, GOING_AWAY_REASON);
                            close_socket(&mut socket, code, reason, Some(&mut ctl_rx)).await;
                            break;
                        }
                        Signal::Cut => break,
                    }
                }
                incoming = socket.recv() => match incoming {
                    // No client-to-server messages yet: anything but a close is discarded.
                    Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                    Some(Ok(Message::Pong(_))) => awaiting_pong = false,
                    Some(Ok(_)) => {}
                },
                Some(text) = out_rx.recv() => {
                    if !send(&mut socket, Message::Text(text.into())).await {
                        break;
                    }
                }
                _ = ping.tick() => {
                    if awaiting_pong {
                        break;
                    }
                    awaiting_pong = true;
                    if !send(&mut socket, Message::Ping(Default::default())).await {
                        break;
                    }
                    if !self.still_valid(member.token.as_deref()).await {
                        let (code, reason) = (close_code::SESSION_ENDED, "session ended");
                        close_socket(&mut socket, code, reason, Some(&mut ctl_rx)).await;
                        break;
                    }
                }
            }
        }
        user_pump.abort();
        conn.leave_all();
    }
}

/// Removes the socket from the hub when its serve loop ends, however it ends.
struct Registered {
    hub: Arc<Hub>,
    id: u64,
}

impl Drop for Registered {
    fn drop(&mut self) {
        self.hub.remove(self.id);
    }
}

/// Writes one frame within [`WRITE_TIMEOUT`]; `false` when the socket is gone.
async fn send(socket: &mut WebSocket, msg: Message) -> bool {
    matches!(timeout(WRITE_TIMEOUT, socket.send(msg)).await, Ok(Ok(())))
}

/// Sends a close frame and waits for the client's one (bounded by [`CLOSE_WAIT`], cut short by
/// [`Signal::Cut`]).
async fn close_socket(
    socket: &mut WebSocket,
    code: u16,
    reason: &str,
    ctl: Option<&mut watch::Receiver<Signal>>,
) {
    let frame = CloseFrame {
        code,
        reason: reason.to_owned().into(),
    };
    if !send(socket, Message::Close(Some(frame))).await {
        return;
    }
    let drain = async {
        while let Some(Ok(msg)) = socket.recv().await {
            if matches!(msg, Message::Close(_)) {
                break;
            }
        }
    };
    let cut = async {
        match ctl {
            Some(rx) => {
                let _ = rx.wait_for(|s| *s == Signal::Cut).await;
            }
            None => std::future::pending::<()>().await,
        }
    };
    tokio::select! {
        _ = drain => {}
        _ = cut => {}
        _ = tokio::time::sleep(CLOSE_WAIT) => {}
    }
}

/// State of one socket shared with its pub/sub pumps.
struct Conn {
    ps: Arc<dyn PubSub>,
    session_id: String,
    ctl: Ctl,
    out: mpsc::Sender<String>,
    rooms: Mutex<HashMap<String, JoinHandle<()>>>,
}

impl Conn {
    fn rooms(&self) -> MutexGuard<'_, HashMap<String, JoinHandle<()>>> {
        self.rooms.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Queues an envelope; a full buffer means the client missed an event: close with 4008.
    /// `false` once the socket is gone.
    fn deliver(&self, envelope: &Envelope) -> bool {
        let Ok(text) = serde_json::to_string(envelope) else {
            return true;
        };
        match self.out.try_send(text) {
            Ok(()) => true,
            Err(mpsc::error::TrySendError::Full(_)) => {
                let reason = "too slow".to_owned();
                kick(
                    &self.ctl,
                    CloseRequest {
                        code: close_code::TOO_SLOW,
                        reason,
                    },
                );
                true
            }
            Err(mpsc::error::TrySendError::Closed(_)) => false,
        }
    }

    async fn join(self: &Arc<Self>, room: String) {
        if self.rooms().contains_key(&room) {
            return;
        }
        let sub = match self.ps.subscribe(&format!("{ROOM_TOPIC}{room}")).await {
            Ok(sub) => sub,
            Err(e) => {
                tracing::warn!(room = %room, error = %e, "realtime: join failed");
                return;
            }
        };
        // Joined meanwhile by another frame: the new subscription is dropped.
        if let std::collections::hash_map::Entry::Vacant(slot) = self.rooms().entry(room) {
            slot.insert(tokio::spawn(room_pump(self.clone(), sub)));
        }
    }

    fn leave(&self, room: &str) {
        if let Some(pump) = self.rooms().remove(room) {
            pump.abort();
        }
    }

    fn leave_all(&self) {
        for (_, pump) in self.rooms().drain() {
            pump.abort();
        }
    }
}

/// Frames of the member topic: envelopes, join / leave and close requests.
async fn user_pump(conn: Arc<Conn>, mut sub: Subscription) {
    while let Some(msg) = sub.recv().await {
        let Ok(frame) = serde_json::from_slice::<Frame>(&msg.payload) else {
            continue;
        };
        if let Some(req) = frame.close {
            if frame.session.is_empty() || frame.session == conn.session_id {
                kick(&conn.ctl, req);
            }
        } else if !frame.join.is_empty() {
            conn.join(frame.join).await;
        } else if !frame.leave.is_empty() {
            conn.leave(&frame.leave);
        } else if let Some(e) = frame.envelope
            && !conn.deliver(&e)
        {
            break;
        }
    }
}

/// Envelopes of one room topic.
async fn room_pump(conn: Arc<Conn>, mut sub: Subscription) {
    while let Some(msg) = sub.recv().await {
        if let Ok(Frame {
            envelope: Some(e), ..
        }) = serde_json::from_slice::<Frame>(&msg.payload)
            && !conn.deliver(&e)
        {
            break;
        }
    }
}

#[async_trait]
impl Sender for Hub {
    async fn send_to_user(&self, user_id: &str, envelope: &Envelope) -> Result<()> {
        let frame = Frame {
            envelope: Some(envelope.clone()),
            ..Frame::default()
        };
        self.publish(format!("{USER_TOPIC}{user_id}"), &frame).await
    }

    async fn send_to_room(&self, room: &str, envelope: &Envelope) -> Result<()> {
        let frame = Frame {
            envelope: Some(envelope.clone()),
            ..Frame::default()
        };
        self.publish(format!("{ROOM_TOPIC}{room}"), &frame).await
    }

    async fn join(&self, user_id: &str, room: &str) -> Result<()> {
        let frame = Frame {
            join: room.to_owned(),
            ..Frame::default()
        };
        self.publish(format!("{USER_TOPIC}{user_id}"), &frame).await
    }

    async fn leave(&self, user_id: &str, room: &str) -> Result<()> {
        let frame = Frame {
            leave: room.to_owned(),
            ..Frame::default()
        };
        self.publish(format!("{USER_TOPIC}{user_id}"), &frame).await
    }
}

#[async_trait]
impl Closer for Hub {
    async fn close_user(&self, user_id: &str, code: u16, reason: &str) -> Result<()> {
        let frame = Frame {
            close: Some(CloseRequest {
                code,
                reason: reason.to_owned(),
            }),
            ..Frame::default()
        };
        self.publish(format!("{USER_TOPIC}{user_id}"), &frame).await
    }

    async fn close_session(
        &self,
        user_id: &str,
        session_id: &str,
        code: u16,
        reason: &str,
    ) -> Result<()> {
        let frame = Frame {
            close: Some(CloseRequest {
                code,
                reason: reason.to_owned(),
            }),
            session: session_id.to_owned(),
            ..Frame::default()
        };
        self.publish(format!("{USER_TOPIC}{user_id}"), &frame).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: send_to_user reaches every socket of the member (memory pubsub, two hubs)"]
    fn send_to_user_fans_out_across_hubs() {}
    #[test]
    #[ignore = "test ticket: join then send_to_room reaches the member; after leave it does not"]
    fn join_send_to_room_leave() {}
    #[test]
    #[ignore = "test ticket: the socket above max_sockets_per_member closes with 4029"]
    fn cap_closes_with_4029() {}
    #[test]
    #[ignore = "test ticket: a reader that never reads closes with 4008 after SEND_BUFFER envelopes"]
    fn slow_reader_closes_with_4008() {}
    #[test]
    #[ignore = "test ticket: close_user closes with the code; close_session only that session"]
    fn close_user_and_close_session() {}
    #[test]
    #[ignore = "test ticket: SessionCheck false after a ping closes with 4001 (paused tokio clock)"]
    fn recheck_false_closes_with_4001() {}
    #[test]
    #[ignore = "test ticket: Hub::close sends 1001, waits for handshakes, cuts at the budget and refuses new sockets"]
    fn close_waits_then_cuts() {}
}
