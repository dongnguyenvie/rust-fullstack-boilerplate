//! In-process driver on tokio broadcast (`PUBSUB_DRIVER=memory`): one channel per topic; a
//! lagging subscriber skips the messages it missed (at most once).

use std::collections::HashMap;
use std::sync::Mutex;

use async_trait::async_trait;
use tokio::sync::{broadcast, mpsc};
use tokio::task::JoinHandle;

use crate::{DEFAULT_BUFFER, Message, PubSub, PubSubError, Result, Subscription};

struct State {
    topics: HashMap<String, broadcast::Sender<Message>>,
    tasks: Vec<JoinHandle<()>>,
    closed: bool,
}

/// In-memory [`PubSub`].
pub struct MemoryPubSub {
    buffer: usize,
    state: Mutex<State>,
}

impl MemoryPubSub {
    /// Subscribers buffer up to `buffer` messages each (0 = [`DEFAULT_BUFFER`]).
    pub fn new(buffer: usize) -> Self {
        let buffer = if buffer == 0 { DEFAULT_BUFFER } else { buffer };
        Self {
            buffer,
            state: Mutex::new(State {
                topics: HashMap::new(),
                tasks: Vec::new(),
                closed: false,
            }),
        }
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, State>> {
        let s = self
            .state
            .lock()
            .map_err(|_| PubSubError::Backend("poisoned".into()))?;
        if s.closed {
            Err(PubSubError::Closed)
        } else {
            Ok(s)
        }
    }
}

#[async_trait]
impl PubSub for MemoryPubSub {
    async fn publish(&self, topic: &str, payload: &[u8]) -> Result<()> {
        let s = self.lock()?;
        if let Some(tx) = s.topics.get(topic) {
            // No receiver is not an error: nobody listens.
            let _ = tx.send(Message {
                topic: topic.to_owned(),
                payload: payload.to_vec(),
            });
        }
        Ok(())
    }

    async fn subscribe(&self, topic: &str) -> Result<Subscription> {
        let mut s = self.lock()?;
        let buffer = self.buffer;
        let mut brx = s
            .topics
            .entry(topic.to_owned())
            .or_insert_with(|| broadcast::channel(buffer).0)
            .subscribe();
        let (tx, rx) = mpsc::channel(1);
        let task = tokio::spawn(async move {
            loop {
                match brx.recv().await {
                    Ok(m) => {
                        if tx.send(m).await.is_err() {
                            break;
                        }
                    }
                    Err(broadcast::error::RecvError::Lagged(_)) => {}
                    Err(broadcast::error::RecvError::Closed) => break,
                }
            }
        });
        s.tasks.retain(|t| !t.is_finished());
        s.tasks.push(task);
        Ok(Subscription::new(rx))
    }

    async fn close(&self) -> Result<()> {
        let mut s = self
            .state
            .lock()
            .map_err(|_| PubSubError::Backend("poisoned".into()))?;
        s.closed = true;
        s.topics.clear();
        for t in s.tasks.drain(..) {
            t.abort();
        }
        Ok(())
    }
}
