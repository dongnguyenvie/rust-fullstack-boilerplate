//! The queue and event fakes, and [`Fakes`], which puts every fake into `Deps`.

use std::sync::{Arc, Mutex, MutexGuard};

use rb_infra_events::{Event, EventsError, MemoryOutbox, Publisher};
use rb_infra_mailer::{Renderer, TemplatedMailer};
use rb_infra_queue::{BoxFuture, EnqueueOptions, Queue, QueueError, validate_name};
use rb_kernel_db::Tx;
use rb_kernel_platform::Deps;
use serde_json::Value;

use crate::{CaptureMailer, FakePush, MemoryStore, TestClock};

/// One recorded enqueue.
#[derive(Debug, Clone)]
pub struct Pushed {
    pub id: String,
    pub name: String,
    pub payload: Value,
    pub opts: EnqueueOptions,
}

/// A [`Queue`] that records jobs and never runs them. It does not deduplicate: two enqueues with
/// one dedupe id are two records.
#[derive(Default)]
pub struct FakeQueue {
    pushed: Mutex<Vec<Pushed>>,
    cancelled: Mutex<Vec<String>>,
}

impl FakeQueue {
    pub fn new() -> Self {
        Self::default()
    }

    /// Every enqueue, in order.
    pub fn pushed(&self) -> Vec<Pushed> {
        lock(&self.pushed).clone()
    }

    /// Every id handed to `cancel`.
    pub fn cancelled(&self) -> Vec<String> {
        lock(&self.cancelled).clone()
    }

    /// The jobs called `name`; fails when there is none.
    #[track_caller]
    pub fn assert_pushed(&self, name: &str) -> Vec<Pushed> {
        let found = self.named(name);
        assert!(
            !found.is_empty(),
            "expected the job {name:?}; pushed: {:?}",
            self.names()
        );
        found
    }

    /// Fails unless the job `name` was pushed exactly `n` times.
    #[track_caller]
    pub fn assert_pushed_times(&self, name: &str, n: usize) -> Vec<Pushed> {
        let found = self.named(name);
        assert_eq!(found.len(), n, "job {name:?}; pushed: {:?}", self.names());
        found
    }

    #[track_caller]
    pub fn assert_not_pushed(&self, name: &str) {
        self.assert_pushed_times(name, 0);
    }

    #[track_caller]
    pub fn assert_nothing_pushed(&self) {
        let names = self.names();
        assert!(names.is_empty(), "expected no job; pushed: {names:?}");
    }

    fn named(&self, name: &str) -> Vec<Pushed> {
        self.pushed()
            .into_iter()
            .filter(|p| p.name == name)
            .collect()
    }

    fn names(&self) -> Vec<String> {
        self.pushed().into_iter().map(|p| p.name).collect()
    }
}

impl Queue for FakeQueue {
    fn enqueue<'a>(
        &'a self,
        name: &'a str,
        payload: Value,
        opts: EnqueueOptions,
    ) -> BoxFuture<'a, Result<String, QueueError>> {
        Box::pin(async move {
            validate_name(name)?;
            let id = opts
                .dedupe_id
                .clone()
                .unwrap_or_else(rb_kernel_core::ids::new_string);
            lock(&self.pushed).push(Pushed {
                id: id.clone(),
                name: name.to_owned(),
                payload,
                opts,
            });
            Ok(id)
        })
    }

    fn cancel<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), QueueError>> {
        Box::pin(async move {
            lock(&self.cancelled).push(id.to_owned());
            Ok(())
        })
    }
}

/// A [`Publisher`] that records domain events and delivers none (a `MemoryOutbox` with
/// assertions). It does not join the transaction: an event of a rolled-back one stays recorded.
#[derive(Default)]
pub struct FakeEvents {
    outbox: MemoryOutbox,
}

impl FakeEvents {
    pub fn new() -> Self {
        Self::default()
    }

    /// Every event, in publish order.
    pub fn published(&self) -> Vec<Event> {
        self.outbox.published("")
    }

    /// The events of `topic`; fails when there is none.
    #[track_caller]
    pub fn assert_published(&self, topic: &str) -> Vec<Event> {
        let found = self.outbox.published(topic);
        assert!(
            !found.is_empty(),
            "expected the event {topic:?}; published: {:?}",
            self.topics()
        );
        found
    }

    #[track_caller]
    pub fn assert_not_published(&self, topic: &str) {
        assert!(
            self.outbox.published(topic).is_empty(),
            "expected no event {topic:?}"
        );
    }

    #[track_caller]
    pub fn assert_nothing_published(&self) {
        let topics = self.topics();
        assert!(
            topics.is_empty(),
            "expected no event; published: {topics:?}"
        );
    }

    fn topics(&self) -> Vec<String> {
        self.published().into_iter().map(|e| e.topic).collect()
    }
}

impl Publisher for FakeEvents {
    fn publish<'a, 'c>(
        &'a self,
        tx: &'a mut Tx<'c>,
        topic: &'a str,
        payload: Value,
    ) -> BoxFuture<'a, Result<(), EventsError>> {
        self.outbox.publish(tx, topic, payload)
    }
}

/// One of each fake. [`install`](Self::install) replaces the mailer, object store, push sender
/// and clock of `deps`; [`install_jobs`](Self::install_jobs) replaces the queue and the event
/// publisher, so nothing runs in the background. Call both before the modules are built: a module
/// keeps the `Arc`s it was given.
#[derive(Clone, Default)]
pub struct Fakes {
    pub mail: Arc<CaptureMailer>,
    pub storage: Arc<MemoryStore>,
    pub push: Arc<FakePush>,
    pub clock: Arc<TestClock>,
    pub queue: Arc<FakeQueue>,
    pub events: Arc<FakeEvents>,
}

impl Fakes {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn install(&self, deps: &mut Deps) {
        deps.mailer = self.mail.clone();
        // Templated mail renders the real templates and lands in the same fake.
        deps.mail = Arc::new(TemplatedMailer::new(
            Renderer::embedded(),
            self.mail.clone(),
        ));
        deps.storage = self.storage.clone();
        deps.push = self.push.clone();
        deps.clock = self.clock.clone();
    }

    pub fn install_jobs(&self, deps: &mut Deps) {
        deps.jobs = self.queue.clone();
        deps.events = self.events.clone();
    }
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

#[cfg(test)]
mod tests {
    use rb_infra_queue::QueueExt;
    use serde_json::json;

    use super::*;

    #[tokio::test]
    async fn queue_records_and_asserts() {
        let q = FakeQueue::new();
        q.assert_nothing_pushed();
        let id = q
            .enqueue_json(
                "users.send-digest",
                &json!({"id": 1}),
                EnqueueOptions::new().dedupe_id("users:send-digest:1"),
            )
            .await
            .unwrap();
        assert_eq!(id, "users:send-digest:1");
        assert_eq!(q.assert_pushed("users.send-digest")[0].payload["id"], 1);
        q.assert_pushed_times("users.send-digest", 1);
        q.assert_not_pushed("users.other");
        q.cancel(&id).await.unwrap();
        assert_eq!(q.cancelled(), [id]);
        assert!(
            q.enqueue_json("not a name", &1, EnqueueOptions::new())
                .await
                .is_err(),
            "names are checked as the real queue checks them"
        );
    }

    #[test]
    #[should_panic(expected = "expected the job \"users.missing\"")]
    fn assert_pushed_fails_on_a_missing_job() {
        FakeQueue::new().assert_pushed("users.missing");
    }
}
