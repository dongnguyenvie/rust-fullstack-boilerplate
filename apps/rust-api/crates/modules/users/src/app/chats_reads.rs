//! The provider the chats module reads members through (Go `port.ChatsReads`, CHA-28, CHA-52,
//! CHA-105, ADM-40). It answers in the DTOs of `rb_mod_users_port`; RB-7.4 adapts it to the trait
//! chats declares.

use std::collections::HashMap;
use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_mod_users_port::chats::ChatMember;

use super::UseCases;

/// Gives the chats module the members it shows in a chat.
pub struct ChatsReadsProvider {
    cases: Arc<UseCases>,
}

impl ChatsReadsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// The members among `ids`, keyed by id; an unknown id is missing. One query.
    pub async fn chat_members(
        &self,
        ids: &[String],
    ) -> Result<HashMap<String, ChatMember>, AppError> {
        let rows = self
            .cases
            .repo
            .find_users(self.cases.db.conn(), ids)
            .await?;
        Ok(rows
            .into_iter()
            .map(|u| {
                (
                    u.id,
                    ChatMember {
                        status: u.status,
                        first_name: u.first_name,
                        locale: u.locale,
                    },
                )
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: chat_members returns the members among ids and leaves unknown ids out"]
    fn chat_members_repo() {}
}
