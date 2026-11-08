use rb_kernel_core::AppError;

use super::{UseCases, photo_lock};
use crate::domain::errors::not_found;

/// What `deletePhoto` returns.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DeletePhoto {
    pub ok: bool,
}

impl UseCases {
    /// Soft-deletes one of the member's photos, closes the position gap and releases the file
    /// (PHO-7). A failed release is logged: the cleanup job retires the file later.
    pub async fn delete_photo(
        &self,
        user_id: &str,
        photo_id: &str,
    ) -> Result<DeletePhoto, AppError> {
        let mut tx = self.db.begin().await?;
        let file_id = match self.delete_in(&mut tx, user_id, photo_id).await {
            Ok(file_id) => file_id,
            Err(err) => {
                let _ = tx.rollback().await;
                return Err(err);
            }
        };
        tx.commit().await?;
        if let Err(err) = self.consumers.files.release(&file_id).await {
            tracing::warn!(file_id = %file_id, error = %err, "photos: release file failed");
        }
        Ok(DeletePhoto { ok: true })
    }

    async fn delete_in(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        user_id: &str,
        photo_id: &str,
    ) -> Result<String, AppError> {
        self.repo.lock(tx.conn(), &photo_lock(user_id)).await?;
        let photo = if rb_kernel_core::ids::valid(photo_id) {
            self.repo.live_photo(tx.conn(), user_id, photo_id).await?
        } else {
            None
        };
        let Some(photo) = photo else {
            return Err(not_found());
        };
        self.repo
            .soft_delete_photo(tx.conn(), &photo.id, self.clock.now())
            .await?;
        self.compact_positions(tx, user_id).await?;
        Ok(photo.file_id)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: delete_photo soft-deletes, compacts positions and releases the file; NOT_FOUND for another member's photo"]
    fn delete_photo_rules() {}
}
