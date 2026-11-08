//! The send-time checks of a push (Go `biz/push_gate.go`, NTF-2, NTF-4): both members pushable,
//! no block between them, the conversation still open and not on screen.

use rb_kernel_core::AppError;
use rb_kernel_core::enums::{MemberStatus, NotificationType};

use super::UseCases;
use super::ports::PushAccount;
use crate::domain::jobs::PushPayload;

/// What the text of an allowed push needs.
#[derive(Debug, Clone, Default)]
pub(super) struct PushContext {
    pub recipient_locale: String,
    pub actor_name: String,
}

fn pushable(a: Option<&PushAccount>) -> bool {
    let Some(a) = a else { return false };
    if a.purged {
        return false;
    }
    [
        MemberStatus::Active,
        MemberStatus::Paused,
        MemberStatus::Hidden,
    ]
    .iter()
    .any(|s| s.as_str() == a.status)
}

impl UseCases {
    /// The context of the push, or `None` when it must not go.
    pub(super) async fn allow_push(
        &self,
        j: &PushPayload,
    ) -> Result<Option<PushContext>, AppError> {
        let accounts = &self.consumers.accounts;
        let recipient = accounts.account(&j.recipient_id).await?;
        if !pushable(recipient.as_ref()) {
            return Ok(None);
        }
        let Some(recipient) = recipient else {
            return Ok(None);
        };
        let actor = if j.actor_id == j.recipient_id {
            recipient.clone()
        } else {
            match accounts.account(&j.actor_id).await? {
                Some(a) if pushable(Some(&a)) => a,
                _ => return Ok(None),
            }
        };
        let blocked = self
            .consumers
            .blocks
            .blocked_among(&j.recipient_id, std::slice::from_ref(&j.actor_id))
            .await?;
        if blocked.contains(&j.actor_id) {
            return Ok(None);
        }
        if !self.still_valid(j).await? {
            return Ok(None);
        }
        Ok(Some(PushContext {
            recipient_locale: recipient.locale,
            actor_name: actor.first_name.unwrap_or_default(),
        }))
    }

    async fn still_valid(&self, j: &PushPayload) -> Result<bool, AppError> {
        match j.kind {
            NotificationType::NewMessage => {
                let chats = &self.consumers.chats;
                if chats.conversation_open(&j.conversation_id).await? != Some(true) {
                    return Ok(false);
                }
                Ok(!chats.is_viewing(&j.recipient_id, &j.conversation_id).await)
            }
        }
    }

    /// The unread count; the badge fails open (no badge).
    pub(super) async fn badge(&self, user_id: &str) -> Option<u32> {
        let n = self.consumers.chats.unread_messages(user_id).await.ok()?;
        Some(u32::try_from(n.max(0)).unwrap_or(u32::MAX))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: allow_push skips unknown, purged, suspended or blocked members, a closed or viewed conversation; actor name and recipient locale (Go push_gate_test.go)"]
    fn allow_push_cases() {}
}
