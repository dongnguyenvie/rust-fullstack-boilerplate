use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::paging::{self, Page, PageInput};
use serde::{Deserialize, Serialize};

use super::{ConversationView, UseCases};
use crate::domain::errors::not_found;

/// The keyset of the list (Go `conversationCursor`).
#[derive(Debug, Serialize, Deserialize)]
struct Cursor {
    #[serde(rename = "At")]
    at: DateTime<Utc>,
    #[serde(rename = "ID")]
    id: String,
}

impl UseCases {
    /// CHA-21..23: the open conversations with a message, latest first. A bad cursor is
    /// `NOT_FOUND`.
    pub async fn conversations(
        &self,
        user_id: &str,
        input: PageInput,
    ) -> Result<Page<ConversationView>, AppError> {
        let after = match input.after() {
            None => None,
            Some(c) => {
                let c: Cursor = paging::decode(c).map_err(|_| not_found())?;
                if c.id.is_empty() || c.at.timestamp() <= -62_000_000_000 {
                    return Err(not_found());
                }
                Some((c.at, c.id))
            }
        };
        let rows = self
            .repo
            .list_conversations(self.db.conn(), user_id, after, input.fetch_limit() as i64)
            .await?;
        let page = paging::build(rows, &input, |r| Cursor {
            at: r.conversation.last_message_at.unwrap_or_default(),
            id: r.conversation.id.clone(),
        })?;
        let data = self.conversation_views(user_id, &page.data).await?;
        Ok(Page {
            data,
            page_info: page.page_info,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: conversations drops blocked and inactive others, a bad cursor is NOT_FOUND"]
    fn conversations_rules() {}
}
