use rb_kernel_core::AppError;
use rb_kernel_core::enums::MemberStatus;

use super::{MemberRow, UseCases};
use crate::domain::not_found;

impl UseCases {
    /// ACC-193: one member by id, as the directory shows them; NOT_FOUND for a member that is not
    /// ACTIVE or is in a block with the viewer.
    pub async fn member(&self, viewer_id: &str, member_id: &str) -> Result<MemberRow, AppError> {
        let m = match self.repo.find_user(self.db.conn(), member_id).await? {
            Some(m) if m.status == MemberStatus::Active.as_str() => m,
            _ => return Err(not_found()),
        };
        let blocked = self.consumers.blocks.blocked_ids(viewer_id).await?;
        if blocked.iter().any(|id| id == member_id) {
            return Err(not_found());
        }
        let mut rows = self.directory_rows(vec![m]).await;
        rows.pop().ok_or_else(not_found)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: member answers NOT_FOUND for a non-ACTIVE or blocked member"]
    fn member_rules() {}
}
