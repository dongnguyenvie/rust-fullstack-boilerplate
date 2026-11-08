//! `adminAppealQueue` (Go `biz/appeal_queue.go`, MOD-84): the appeals of a status, pending oldest
//! first. The cursor is a row offset (MOD-13).

use rb_kernel_core::paging::{self, PageInfo, PageInput};
use rb_kernel_core::{AppError, Page};
use serde::{Deserialize, Serialize};

use super::UseCases;
use super::appeal_items::AppealItem;

#[derive(Serialize, Deserialize)]
struct OffsetCursor {
    #[serde(rename = "O")]
    o: i64,
}

impl UseCases {
    /// One page; an empty `status` is `PENDING`.
    pub async fn admin_appeal_queue(
        &self,
        status: &str,
        input: PageInput,
    ) -> Result<Page<AppealItem>, AppError> {
        let status = if status.is_empty() { "PENDING" } else { status };
        let offset = match input.after() {
            None => 0,
            Some(c) => paging::decode::<OffsetCursor>(c)?.o.max(0),
        };
        let size = input.size() as i64;
        let rows = self
            .repo
            .appeals_by_status(self.db.conn(), status, offset, size + 1)
            .await?;
        let has_next = rows.len() as i64 > size;
        let page_rows = &rows[..rows.len().min(size as usize)];
        let data = self.appeal_items(page_rows).await?;
        let start = (!data.is_empty())
            .then(|| paging::encode(&OffsetCursor { o: offset }))
            .transpose()?;
        let end = has_next
            .then(|| paging::encode(&OffsetCursor { o: offset + size }))
            .transpose()?;
        Ok(Page {
            data,
            page_info: PageInfo {
                has_next_page: has_next,
                has_previous_page: offset > 0,
                start_cursor: start,
                end_cursor: end,
            },
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: pending oldest first, decided newest first, offset cursor paging"]
    fn admin_appeal_queue_rules() {}
}
