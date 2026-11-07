//! [`Relay`]: drains an [`Outbox`] into the queue in the worker role (ENG-589, ENG-584).

use std::sync::Arc;
use std::time::Duration;

use tokio::sync::watch;
use tokio::task::JoinHandle;

use crate::{BATCH_SIZE, Outbox, RELAY_INTERVAL};

/// The relay of one outbox: every interval, and at once when a publish of this process commits;
/// a full batch is followed by the next at once. Any number of processes may run one: rows are
/// claimed with `FOR UPDATE SKIP LOCKED`.
pub struct Relay {
    outbox: Arc<dyn Outbox>,
    interval: Duration,
}

impl std::fmt::Debug for Relay {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Relay")
            .field("interval", &self.interval)
            .finish_non_exhaustive()
    }
}

impl Relay {
    /// A stopped relay of `outbox`; a zero `interval` is [`RELAY_INTERVAL`].
    pub fn new(outbox: Arc<dyn Outbox>, interval: Duration) -> Self {
        let interval = if interval.is_zero() {
            RELAY_INTERVAL
        } else {
            interval
        };
        Self { outbox, interval }
    }

    /// Runs the relay on a tokio task until [`RelayHandle::shutdown`]. Start it after the queue
    /// workers (`rb_app`).
    pub fn start(self) -> RelayHandle {
        let (stop, stop_rx) = watch::channel(false);
        let task = tokio::spawn(run(self.outbox, self.interval, stop_rx));
        RelayHandle { stop, task }
    }
}

/// The running relay of [`Relay::start`].
#[derive(Debug)]
pub struct RelayHandle {
    stop: watch::Sender<bool>,
    task: JoinHandle<()>,
}

impl RelayHandle {
    /// Stops the relay: the batch in flight finishes within `budget`, past it the task is aborted
    /// and the batch rolls back (its events are relayed on the next start). Runs after the queue
    /// drained (ENG-575); a batch that meets the closed queue rolls back the same way, quietly.
    pub async fn shutdown(self, budget: Duration) {
        let _ = self.stop.send(true);
        let abort = self.task.abort_handle();
        if tokio::time::timeout(budget, self.task).await.is_err() {
            tracing::warn!("events: relay shutdown budget spent; cancelling the batch in flight");
            abort.abort();
        }
    }
}

async fn run(outbox: Arc<dyn Outbox>, interval: Duration, mut stop: watch::Receiver<bool>) {
    loop {
        drain(&*outbox, &stop).await;
        if *stop.borrow() {
            return;
        }
        tokio::select! {
            changed = stop.changed() => {
                if changed.is_err() || *stop.borrow() {
                    return;
                }
            }
            () = tokio::time::sleep(interval) => {}
            () = outbox.woken().notified() => {}
        }
    }
}

/// Relays batches while they come back full.
async fn drain(outbox: &dyn Outbox, stop: &watch::Receiver<bool>) {
    while !*stop.borrow() {
        match outbox.relay_once().await {
            Err(e) => {
                if !e.is_closed() {
                    tracing::error!(component = "events", error = %e, "events: relay failed");
                }
                return;
            }
            Ok(n) if n < BATCH_SIZE => return,
            Ok(_) => {}
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: the relay drains on start, on the interval and when woken by a commit"]
    fn relay_drains_on_tick_and_wake() {}

    #[test]
    #[ignore = "test ticket: a full batch is followed by the next at once"]
    fn relay_follows_full_batch() {}

    #[test]
    #[ignore = "test ticket: shutdown stops the loop; a closed queue is not logged as an error"]
    fn relay_shutdown_quiet_on_closed_queue() {}
}
