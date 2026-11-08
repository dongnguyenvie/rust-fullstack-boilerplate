//! [`NotificationsProvider`]: what other modules ask of notifications through
//! `rb_mod_notifications_port` (Go `biz/push_queue.go`).

use std::sync::Arc;

use rb_infra_queue::{EnqueueOptions, QueueExt};
use rb_kernel_core::AppError;
use rb_mod_notifications_port::PushRequest;

use super::UseCases;
use crate::domain::jobs::{PUSH, PushPayload};

/// Queues pushes for other modules.
pub struct NotificationsProvider {
    cases: Arc<UseCases>,
}

impl NotificationsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// Queues `notifications.push` under `dedupe_id`, after `delay` when set, so a retried event
    /// adds no second waiting job. The gate runs when the job runs. The queue is not
    /// transactional: a caller enqueues after its commit (or from a listener).
    pub async fn send_push(&self, req: &PushRequest) -> Result<(), AppError> {
        enqueue_push(&self.cases.jobs, req).await
    }
}

/// Queues `notifications.push` for `req` (shared with the listeners of this module).
pub(super) async fn enqueue_push(
    jobs: &std::sync::Arc<dyn rb_infra_queue::Queue>,
    req: &PushRequest,
) -> Result<(), AppError> {
    let payload = PushPayload {
        kind: req.kind,
        recipient_id: req.recipient_id.clone(),
        actor_id: req.actor_id.clone(),
        conversation_id: req.conversation_id.clone(),
        text: req.text.clone(),
    };
    let mut opts = EnqueueOptions::new().dedupe_id(req.dedupe_id.clone());
    if let Some(d) = req.delay.filter(|d| !d.is_zero()) {
        opts = opts.delay(d);
    }
    jobs.enqueue_json(PUSH, &payload, opts)
        .await
        .map(|_| ())
        .map_err(|e| {
            AppError::internal(format!(
                "enqueueing push {:?} for {}: {e}",
                req.kind, req.recipient_id
            ))
        })
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: send_push enqueues notifications.push with Go's PushJob JSON, the dedupe id and the delay"]
    fn send_push_enqueues() {}
}
