use std::collections::HashSet;

use rb_kernel_core::AppError;

use super::{ChatsProvider, UnreadRow, UseCases};

/// The tab badges (CHA-20).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct UnreadCounts {
    /// Open conversations with at least one unread message.
    pub conversations: i64,
    /// Unread messages across open conversations (the client shows 99+).
    pub messages: i64,
}

/// Counts the rows of open senders that are not blocked.
pub fn unread_counts(
    rows: &[UnreadRow],
    open: &HashSet<String>,
    blocked: &HashSet<String>,
) -> UnreadCounts {
    let mut out = UnreadCounts::default();
    let mut seen = HashSet::new();
    for r in rows {
        if !open.contains(&r.sender_id) || blocked.contains(&r.sender_id) {
            continue;
        }
        out.messages += r.count;
        if seen.insert(r.conversation_id.as_str()) {
            out.conversations += 1;
        }
    }
    out
}

impl UseCases {
    /// CHA-20: the tab badges, and the NTF-5 push badge. Blocked senders drop out.
    pub async fn unread_summary(&self, user_id: &str) -> Result<UnreadCounts, AppError> {
        let rows = self.repo.unread_rows(self.db.conn(), user_id, None).await?;
        if rows.is_empty() {
            return Ok(UnreadCounts::default());
        }
        let senders: Vec<String> = rows.iter().map(|r| r.sender_id.clone()).collect();
        let cards = self.consumers.members.chat_members(&senders).await?;
        let open: HashSet<String> = cards
            .into_iter()
            .filter(|(_, c)| crate::domain::is_open(&c.status))
            .map(|(id, _)| id)
            .collect();
        let blocked = self
            .consumers
            .blocks
            .blocked_among(user_id, &senders)
            .await?;
        Ok(unread_counts(&rows, &open, &blocked))
    }
}

impl ChatsProvider {
    /// The member's unread rows per conversation and sender, before the open and blocked filters
    /// (`unread_counts`); the notifications adapter applies them with the users and safety reads.
    pub async fn unread_rows(&self, user_id: &str) -> Result<Vec<UnreadRow>, AppError> {
        Ok(self.repo.unread_rows(self.db.conn(), user_id, None).await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: unread_summary counts open conversations and messages, dropping closed senders and blocked ones"]
    fn unread_summary_rules() {}
}
