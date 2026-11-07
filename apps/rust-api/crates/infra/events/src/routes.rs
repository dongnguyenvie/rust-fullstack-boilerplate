//! [`Routes`]: the topic → lanes table a driver keeps, and the enqueue of one event.

use std::collections::BTreeMap;
use std::sync::{Arc, RwLock};

use rb_infra_queue::{EnqueueOptions, Queue, QueueError};

use crate::{Event, EventsError, Router, job_id, job_name};

/// The concurrency-safe topic → lanes table; clones share it.
#[derive(Debug, Clone, Default)]
pub struct Routes {
    lanes: Arc<RwLock<BTreeMap<String, Vec<String>>>>,
}

impl Routes {
    pub fn new() -> Self {
        Self::default()
    }

    /// The lanes listening to `topic`.
    pub fn lanes(&self, topic: &str) -> Vec<String> {
        let lanes = self.lanes.read().unwrap_or_else(|e| e.into_inner());
        lanes.get(topic).cloned().unwrap_or_default()
    }

    /// Enqueues one job per lane listening to `event.topic` (none when nobody listens), each with
    /// the id `<lane>:on:<eventId>`. A closed queue is returned as is
    /// ([`EventsError::is_closed`]); other failures are joined into [`EventsError::Enqueue`].
    pub async fn enqueue(
        &self,
        queue: Option<&dyn Queue>,
        event: &Event,
    ) -> Result<(), EventsError> {
        let lanes = self.lanes(&event.topic);
        if lanes.is_empty() {
            tracing::debug!(topic = %event.topic, event = %event.id, "events: no listener");
            return Ok(());
        }
        let Some(queue) = queue else {
            return Err(EventsError::NoQueue);
        };
        let body = serde_json::to_value(event).map_err(|e| EventsError::Payload {
            topic: event.topic.clone(),
            reason: e.to_string(),
        })?;
        let mut errs = Vec::new();
        for lane in lanes {
            let name = job_name(&lane, &event.topic);
            let opts = EnqueueOptions::new().dedupe_id(job_id(&lane, &event.id));
            match queue.enqueue(&name, body.clone(), opts).await {
                Ok(_) => {}
                Err(QueueError::Closed) => return Err(EventsError::Queue(QueueError::Closed)),
                Err(e) => errs.push(format!("{name}: {e}")),
            }
        }
        if errs.is_empty() {
            Ok(())
        } else {
            Err(EventsError::Enqueue(errs.join("; ")))
        }
    }
}

impl Router for Routes {
    fn route(&self, lane: &str, topic: &str) {
        let mut lanes = self.lanes.write().unwrap_or_else(|e| e.into_inner());
        let entry = lanes.entry(topic.to_owned()).or_default();
        if !entry.iter().any(|l| l == lane) {
            entry.push(lane.to_owned());
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: route keeps a repeated lane once; lanes lists every lane of a topic"]
    fn route_dedupes_lanes() {}

    #[test]
    #[ignore = "test ticket: enqueue adds one job per lane with id <lane>:on:<eventId>; none without listeners"]
    fn enqueue_one_job_per_lane() {}

    #[test]
    #[ignore = "test ticket: enqueue returns the closed queue error as is and joins other failures"]
    fn enqueue_closed_and_joined_errors() {}
}
