//! `rb_infra_pubsub`: publish messages to topics (RB-1 Design; Go `component/pubsub`).
//!
//! Delivery goes to every subscriber of the topic, at most once, with no persistence: a
//! subscriber whose buffer is full misses messages, as with Redis pub/sub. Drivers behind cargo
//! features: `memory` (tokio broadcast, default) and `redis`.

use async_trait::async_trait;

#[cfg(feature = "contract")]
pub mod contract;
#[cfg(feature = "memory")]
pub mod memory;
#[cfg(feature = "redis")]
pub mod redis_driver;

/// Default per-subscriber buffer.
pub const DEFAULT_BUFFER: usize = 64;

/// Pub/sub failure.
#[derive(Debug, thiserror::Error)]
pub enum PubSubError {
    /// A call after `close`.
    #[error("pubsub: closed")]
    Closed,
    /// The backend failed (connection, protocol).
    #[error("pubsub: backend: {0}")]
    Backend(String),
}

pub type Result<T> = std::result::Result<T, PubSubError>;

/// One published payload.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Message {
    pub topic: String,
    pub payload: Vec<u8>,
}

/// Receives the messages of one topic until dropped or the pub/sub is closed.
pub struct Subscription {
    rx: tokio::sync::mpsc::Receiver<Message>,
}

impl Subscription {
    pub(crate) fn new(rx: tokio::sync::mpsc::Receiver<Message>) -> Self {
        Self { rx }
    }

    /// The next message; `None` once the subscription ended.
    pub async fn recv(&mut self) -> Option<Message> {
        self.rx.recv().await
    }

    /// Ends the subscription; `recv` then returns `None`.
    pub fn close(&mut self) {
        self.rx.close();
    }
}

/// The publish / subscribe component.
// async_trait on a `Result`-returning trait trips this lint (false positive).
#[allow(clippy::double_must_use)]
#[async_trait]
pub trait PubSub: Send + Sync {
    async fn publish(&self, topic: &str, payload: &[u8]) -> Result<()>;
    async fn subscribe(&self, topic: &str) -> Result<Subscription>;
    /// Ends every subscription; later calls fail with [`PubSubError::Closed`].
    async fn close(&self) -> Result<()>;
}
