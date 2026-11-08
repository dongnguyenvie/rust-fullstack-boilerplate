use rb_kernel_core::{AppError, ids};
use rb_mod_chats_port::ConversationOpened;

use super::{ConversationView, UseCases};
use crate::domain::errors::{invalid_target, not_allowed, not_found};
use crate::domain::{is_open, ordered_pair};

impl UseCases {
    /// CHA-123..126: opens or returns the 1-1 conversation with a member.
    pub async fn create_conversation(
        &self,
        user_id: &str,
        member_id: &str,
    ) -> Result<ConversationView, AppError> {
        if member_id == user_id {
            return Err(invalid_target());
        }
        self.consume_conversation(user_id).await?;
        let pair = [user_id.to_owned(), member_id.to_owned()];
        let cards = self.consumers.members.chat_members(&pair).await?;
        let me_open = cards.get(user_id).is_some_and(|c| is_open(&c.status));
        let other_active = cards.get(member_id).is_some_and(|c| c.status == "ACTIVE");
        if !me_open || !other_active {
            return Err(not_found());
        }
        if !self.consumers.gate.can_message(user_id, member_id).await? {
            return Err(not_allowed());
        }
        let (low, high) = ordered_pair(user_id, member_id);
        let mut tx = self.db.begin().await?;
        let (id, created) = self
            .repo
            .open_for_pair(tx.conn(), &ids::new_string(), low, high, self.clock.now())
            .await?;
        if created {
            self.publish_conversation_opened(
                &mut tx,
                &ConversationOpened {
                    conversation_id: id.clone(),
                    opened_by: user_id.to_owned(),
                    member_id: member_id.to_owned(),
                },
            )
            .await?;
        }
        tx.commit().await?;
        self.open_view(user_id, &id).await?.ok_or_else(not_found)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: create_conversation refuses oneself, inactive members and the gate; an existing pair is returned without an event"]
    fn create_conversation_rules() {}
}
