use rb_kernel_core::AppError;
use rb_kernel_core::paging::PageInfo;

use super::{MessageQuery, MessageView, UseCases};

/// What `messages` takes.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct MessagesInput {
    pub first: i64,
    /// Messages older than this id.
    pub before: Option<String>,
    /// Messages newer than this id.
    pub after: Option<String>,
}

/// Messages newest first with their cursors.
#[derive(Debug, Clone, PartialEq)]
pub struct MessagePage {
    pub data: Vec<MessageView>,
    pub page_info: PageInfo,
}

impl UseCases {
    /// CHA-23, CHA-15: messages newest first; `before` for history, `after` to catch up.
    pub async fn messages(
        &self,
        user_id: &str,
        conversation_id: &str,
        input: MessagesInput,
    ) -> Result<MessagePage, AppError> {
        let access = self.access(conversation_id, user_id).await?;
        let size = input.first.clamp(1, crate::domain::PAGE_SIZE_MAX);
        let before = input.before.filter(|b| !b.is_empty());
        let after = input.after.filter(|a| !a.is_empty());
        let mut rows = self
            .repo
            .list_messages(
                self.db.conn(),
                &MessageQuery {
                    conversation_id: access.conversation_id.clone(),
                    viewer_id: user_id.to_owned(),
                    before,
                    after: after.clone(),
                    limit: size + 1,
                },
            )
            .await?;
        let more = rows.len() as i64 > size;
        rows.truncate(size as usize);
        if after.is_some() {
            rows.reverse();
        }
        let mut data = Vec::with_capacity(rows.len());
        for m in &rows {
            data.push(
                self.message_view(m, user_id, access.other_last_read.as_deref())
                    .await,
            );
        }
        Ok(MessagePage {
            page_info: PageInfo {
                has_next_page: after.is_none() && more,
                has_previous_page: after.is_some() && more,
                start_cursor: data.first().map(|m| m.id.clone()),
                end_cursor: data.last().map(|m| m.id.clone()),
            },
            data,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: messages before / after paging, cursors and page flags"]
    fn messages_paging() {}
}
