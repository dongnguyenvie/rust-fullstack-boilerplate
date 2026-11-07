//! [`MemoryOutbox`]: the in-process driver of unit tests. It keeps what was published in a list,
//! so a test asserts publications synchronously without Postgres, and relays into any queue like
//! the outbox does. It does not join the transaction: an event published in one that rolls back
//! stays recorded.

use std::sync::{Arc, Mutex};

use chrono::{DateTime, Utc};
use tokio::sync::Notify;

use rb_infra_queue::{BoxFuture, Queue};
use rb_kernel_db::Tx;

use crate::{BATCH_SIZE, Event, EventsError, Outbox, Publisher, Router, Routes, check_topic};

#[derive(Debug, Clone)]
struct Stored {
    event: Event,
    relayed_at: Option<DateTime<Utc>>,
}

/// The in-memory [`Outbox`].
#[derive(Default)]
pub struct MemoryOutbox {
    routes: Routes,
    queue: Option<Arc<dyn Queue>>,
    wake: Notify,
    rows: Mutex<Vec<Stored>>,
}

impl std::fmt::Debug for MemoryOutbox {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("MemoryOutbox")
            .field("routes", &self.routes)
            .finish_non_exhaustive()
    }
}

impl MemoryOutbox {
    /// An empty outbox whose relay enqueues into `queue` (`None` when a test only reads
    /// [`Self::published`]).
    pub fn new(queue: Option<Arc<dyn Queue>>) -> Self {
        Self {
            queue,
            ..Self::default()
        }
    }

    /// Records an event without a transaction (what [`Publisher::publish`] does, for a test that
    /// has no `Tx`).
    pub fn record(&self, topic: &str, payload: serde_json::Value) -> Result<(), EventsError> {
        check_topic(topic)?;
        let event = Event {
            id: rb_kernel_core::ids::new_string(),
            topic: topic.to_owned(),
            payload,
            created_at: Utc::now(),
        };
        self.lock().push(Stored {
            event,
            relayed_at: None,
        });
        self.wake.notify_one();
        Ok(())
    }

    /// The events of `topic` in publish order (every topic when `topic` is empty).
    pub fn published(&self, topic: &str) -> Vec<Event> {
        self.lock()
            .iter()
            .filter(|r| topic.is_empty() || r.event.topic == topic)
            .map(|r| r.event.clone())
            .collect()
    }

    /// The routes [`crate::listen`] fills.
    pub fn routes(&self) -> &Routes {
        &self.routes
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, Vec<Stored>> {
        self.rows.lock().unwrap_or_else(|e| e.into_inner())
    }
}

impl Publisher for MemoryOutbox {
    fn publish<'a, 'c>(
        &'a self,
        _tx: &'a mut Tx<'c>,
        topic: &'a str,
        payload: serde_json::Value,
    ) -> BoxFuture<'a, Result<(), EventsError>> {
        Box::pin(std::future::ready(self.record(topic, payload)))
    }
}

impl Router for MemoryOutbox {
    fn route(&self, lane: &str, topic: &str) {
        self.routes.route(lane, topic);
    }
}

impl Outbox for MemoryOutbox {
    fn relay_once(&self) -> BoxFuture<'_, Result<usize, EventsError>> {
        Box::pin(async move {
            // Copy the batch out so no lock is held across an enqueue.
            let batch: Vec<Event> = self
                .lock()
                .iter()
                .filter(|r| r.relayed_at.is_none())
                .take(BATCH_SIZE)
                .map(|r| r.event.clone())
                .collect();
            let mut done = Vec::with_capacity(batch.len());
            for event in batch {
                match self.routes.enqueue(self.queue.as_deref(), &event).await {
                    Ok(()) => done.push(event.id),
                    Err(e) if e.is_closed() => return Err(e),
                    Err(e) => {
                        tracing::debug!(event = %event.id, error = %e, "events: memory relay failed");
                    }
                }
            }
            let now = Utc::now();
            let mut rows = self.lock();
            for r in rows.iter_mut().filter(|r| done.contains(&r.event.id)) {
                r.relayed_at = Some(now);
            }
            Ok(done.len())
        })
    }

    fn sweep(&self, before: DateTime<Utc>, limit: i64) -> BoxFuture<'_, Result<u64, EventsError>> {
        Box::pin(async move {
            let mut rows = self.lock();
            let mut n: u64 = 0;
            let limit = u64::try_from(limit).unwrap_or(0);
            rows.retain(|r| {
                let old = r.relayed_at.is_some_and(|t| t < before);
                if old && n < limit {
                    n += 1;
                    false
                } else {
                    true
                }
            });
            Ok(n)
        })
    }

    fn woken(&self) -> &Notify {
        &self.wake
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: record keeps events in order; published filters by topic"]
    fn record_and_published() {}

    #[test]
    #[ignore = "test ticket: relay_once enqueues into the memory queue and marks events relayed once"]
    fn relay_once_marks_relayed() {}

    #[test]
    #[ignore = "test ticket: sweep deletes relayed events older than before, up to limit"]
    fn sweep_respects_limit() {}
}
