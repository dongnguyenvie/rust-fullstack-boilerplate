//! `adminFlagQueue` (Go `biz/flag_queue.go`, MOD-39): unresolved flags, urgent first, then oldest.

use rb_kernel_core::paging::PageInput;
use rb_kernel_core::{AppError, Page};

use super::reports::{offset_of, offset_page};
use super::{FlagItem, UseCases};

impl UseCases {
    /// One page; an empty `typ` is every type.
    pub async fn admin_flag_queue(
        &self,
        typ: &str,
        input: PageInput,
    ) -> Result<Page<FlagItem>, AppError> {
        let offset = offset_of(&input)?;
        let size = input.size();
        let rows = self
            .consumers
            .flags
            .flag_queue(self.db.conn(), typ, offset, input.fetch_limit() as i64)
            .await?;
        let has_next = rows.len() > size;
        let data = self.flag_items(&rows[..rows.len().min(size)]).await?;
        offset_page(data, has_next, &input, offset)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: urgent first then oldest, type filter, offset cursor paging"]
    fn admin_flag_queue_rules() {}
}
