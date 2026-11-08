use rb_kernel_core::AppError;

use super::{PhotoView, UseCases};
use crate::domain::errors::not_found;

/// What `memberPhotos` returns: another member's gallery in order.
pub type MemberPhotos = Vec<PhotoView>;

impl UseCases {
    /// A member's gallery; NOT_FOUND when the member is hidden or in a block with the viewer
    /// (PHO-9).
    pub async fn member_photos(
        &self,
        viewer_id: &str,
        member_id: &str,
    ) -> Result<MemberPhotos, AppError> {
        if viewer_id != member_id {
            if !self.consumers.members.visible(member_id).await? {
                return Err(not_found());
            }
            if self
                .consumers
                .blocks
                .is_blocked(viewer_id, member_id)
                .await?
            {
                return Err(not_found());
            }
        }
        let rows = self.repo.active_photos(self.db.conn(), member_id).await?;
        self.views(&rows).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: member_photos answers NOT_FOUND for a hidden, blocked or unknown member"]
    fn member_photos_rules() {}
}
