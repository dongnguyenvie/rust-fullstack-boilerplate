use rb_kernel_core::AppError;

use super::{PhotoView, UseCases};

/// What `myPhotos` returns: the signed-in member's photos in order.
pub type MyPhotos = Vec<PhotoView>;

impl UseCases {
    /// The member's live photos with signed URLs (PHO-6).
    pub async fn my_photos(&self, user_id: &str) -> Result<MyPhotos, AppError> {
        let rows = self.repo.active_photos(self.db.conn(), user_id).await?;
        self.views(&rows).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: my_photos lists live photos by position"]
    fn my_photos_rules() {}
}
