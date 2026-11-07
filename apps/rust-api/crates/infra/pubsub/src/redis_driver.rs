//! Redis driver (`PUBSUB_DRIVER=redis`): `PUBLISH`, and one dedicated subscribe connection per
//! `subscribe` call. Channels are named `prefix + topic` (config `REDIS_KEY_PREFIX`); a message of
//! another prefix never crosses over. At most once, like the memory driver.

use std::sync::Mutex;

use async_trait::async_trait;
use deadpool_redis::{Config, Pool, Runtime};
use futures_util::StreamExt;
use redis::AsyncCommands;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;

use crate::{DEFAULT_BUFFER, Message, PubSub, PubSubError, Result, Subscription};

fn backend(e: impl std::fmt::Display) -> PubSubError {
    PubSubError::Backend(e.to_string())
}

struct State {
    tasks: Vec<JoinHandle<()>>,
    closed: bool,
}

/// Redis-backed [`PubSub`].
pub struct RedisPubSub {
    client: redis::Client,
    pool: Pool,
    prefix: String,
    buffer: usize,
    state: Mutex<State>,
}

impl RedisPubSub {
    /// Connects to `url` and pings it; subscribers buffer up to `buffer` messages (0 = default).
    pub async fn connect(url: &str, prefix: &str, buffer: usize) -> Result<Self> {
        let client = redis::Client::open(url).map_err(backend)?;
        let pool = Config::from_url(url)
            .create_pool(Some(Runtime::Tokio1))
            .map_err(backend)?;
        let mut conn = pool.get().await.map_err(backend)?;
        redis::cmd("PING")
            .query_async::<()>(&mut conn)
            .await
            .map_err(backend)?;
        Ok(Self {
            client,
            pool,
            prefix: prefix.to_owned(),
            buffer: if buffer == 0 { DEFAULT_BUFFER } else { buffer },
            state: Mutex::new(State {
                tasks: Vec::new(),
                closed: false,
            }),
        })
    }

    fn check(&self) -> Result<()> {
        match self.state.lock() {
            Ok(s) if s.closed => Err(PubSubError::Closed),
            Ok(_) => Ok(()),
            Err(_) => Err(backend("poisoned")),
        }
    }
}

#[async_trait]
impl PubSub for RedisPubSub {
    async fn publish(&self, topic: &str, payload: &[u8]) -> Result<()> {
        self.check()?;
        let mut c = self.pool.get().await.map_err(backend)?;
        c.publish::<_, _, ()>(format!("{}{topic}", self.prefix), payload)
            .await
            .map_err(backend)
    }

    async fn subscribe(&self, topic: &str) -> Result<Subscription> {
        self.check()?;
        let channel = format!("{}{topic}", self.prefix);
        let mut ps = self.client.get_async_pubsub().await.map_err(backend)?;
        ps.subscribe(&channel).await.map_err(backend)?;
        let (tx, rx) = mpsc::channel(self.buffer);
        let topic = topic.to_owned();
        let task = tokio::spawn(async move {
            let mut stream = ps.into_on_message();
            while let Some(m) = stream.next().await {
                let msg = Message {
                    topic: topic.clone(),
                    payload: m.get_payload_bytes().to_vec(),
                };
                // A full buffer drops the message (at most once); a dropped receiver ends the task.
                if let Err(mpsc::error::TrySendError::Closed(_)) = tx.try_send(msg) {
                    break;
                }
            }
        });
        let mut s = self.state.lock().map_err(|_| backend("poisoned"))?;
        s.tasks.retain(|t| !t.is_finished());
        s.tasks.push(task);
        Ok(Subscription::new(rx))
    }

    async fn close(&self) -> Result<()> {
        let mut s = self.state.lock().map_err(|_| backend("poisoned"))?;
        s.closed = true;
        for t in s.tasks.drain(..) {
            t.abort();
        }
        self.pool.close();
        Ok(())
    }
}
