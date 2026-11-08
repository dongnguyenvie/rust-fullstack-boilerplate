//! `chats.messageSent`: `new_message` to the recipient (Go `biz/on_message_sent.go`, NTF-1).

use rb_infra_queue::JobResult;
use rb_mod_chats_port::MessageSent;
use rb_mod_notifications_port::{NotificationType, PushRequest, preview};

use super::provider::enqueue_push;
use super::{UseCases, retry};

impl UseCases {
    /// Reacts to `messageSent`: queues the push under `message-<id>`. Idempotent: delivery is at
    /// least once, in no promised order (ENG-91), and the queue id drops a second waiting job.
    pub async fn on_message_sent(&self, event: MessageSent) -> JobResult {
        let req = PushRequest {
            kind: NotificationType::NewMessage,
            recipient_id: event.recipient_id,
            actor_id: event.sender_id,
            conversation_id: event.conversation_id,
            text: event.text.as_deref().map(preview).unwrap_or_default(),
            dedupe_id: format!("message-{}", event.message_id),
            delay: None,
        };
        enqueue_push(&self.jobs, &req).await.map_err(retry)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: on_message_sent queues new_message under message-<id> with the text cut to 80 characters, and is idempotent"]
    fn on_message_sent_idempotent() {}
}
