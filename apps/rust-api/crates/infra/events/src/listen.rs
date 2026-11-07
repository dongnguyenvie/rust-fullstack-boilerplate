//! [`listen`]: a module's listener of a topic, as a queue job routed by the relay (ENG-474).

use std::future::Future;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use serde::de::DeserializeOwned;

use rb_infra_queue::{HandlerOptions, Job, JobError, JobRegistry, JobResult, QueueError};

use crate::{Event, Router, job_name};

/// What a listener learns about the event besides its payload: the event id is the natural key of
/// an idempotent listener (a stored marker, a unique key).
#[derive(Debug, Clone)]
pub struct Delivery {
    pub event_id: String,
    pub topic: String,
    pub created_at: DateTime<Utc>,
    /// 1 on the first run of the listener job.
    pub attempt: u32,
}

/// Registers `handler` as `lane`'s listener of `topic` with the default [`HandlerOptions`]; see
/// [`listen_with`].
pub fn listen<T, F, Fut, R>(
    reg: &mut JobRegistry,
    router: &R,
    lane: &str,
    topic: &str,
    handler: F,
) -> Result<(), QueueError>
where
    T: DeserializeOwned + Send + 'static,
    F: Fn(T, Delivery) -> Fut + Send + Sync + 'static,
    Fut: Future<Output = JobResult> + Send + 'static,
    R: Router + ?Sized,
{
    listen_with(reg, router, lane, topic, HandlerOptions::default(), handler)
}

/// Registers `handler` as `lane`'s listener of `topic`: the job [`job_name`]`(lane, topic)` on
/// `reg`, routed to the relay through `router` (the outbox). Call it in the module's `jobs()`, on
/// the module's own lane. The handler receives the decoded payload; it answers like any job
/// ([`JobError::Retry`] to retry). An event or payload that does not decode fails permanently. A
/// second listener of one lane on one topic is refused ([`QueueError::DuplicateHandler`]).
pub fn listen_with<T, F, Fut, R>(
    reg: &mut JobRegistry,
    router: &R,
    lane: &str,
    topic: &str,
    opts: HandlerOptions,
    handler: F,
) -> Result<(), QueueError>
where
    T: DeserializeOwned + Send + 'static,
    F: Fn(T, Delivery) -> Fut + Send + Sync + 'static,
    Fut: Future<Output = JobResult> + Send + 'static,
    R: Router + ?Sized,
{
    let handler = Arc::new(handler);
    let topic_owned: Arc<str> = Arc::from(topic);
    reg.register_with(&job_name(lane, topic), opts, move |job: Job| {
        let handler = Arc::clone(&handler);
        let topic = Arc::clone(&topic_owned);
        async move {
            let event: Event = serde_json::from_value(job.payload)
                .map_err(|e| JobError::permanent(format!("events: {topic}: {e}")))?;
            let payload: T = serde_json::from_value(event.payload)
                .map_err(|e| JobError::permanent(format!("events: {topic} {}: {e}", event.id)))?;
            let delivery = Delivery {
                event_id: event.id,
                topic: event.topic,
                created_at: event.created_at,
                attempt: job.attempt,
            };
            handler(payload, delivery).await
        }
    })?;
    router.route(lane, topic);
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: listen registers <lane>.on-<topic-kebab> and routes the lane to the topic"]
    fn listen_registers_and_routes() {}

    #[test]
    #[ignore = "test ticket: a second listener of one lane on one topic is refused and not routed twice"]
    fn listen_refuses_duplicate() {}

    #[test]
    #[ignore = "test ticket: an event or payload that does not decode fails the job permanently"]
    fn listen_bad_payload_is_permanent() {}
}
