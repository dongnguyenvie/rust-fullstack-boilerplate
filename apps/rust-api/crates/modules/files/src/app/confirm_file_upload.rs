use rb_infra_storage::StorageError;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::FileStatus;

use super::{UseCases, is_confirmed};
use crate::domain::File;
use crate::domain::errors::{file_mismatch, file_unavailable};

/// What `confirmFileUpload` returns: the file, now `UPLOADED` (or already confirmed).
pub type ConfirmFileUpload = File;

impl UseCases {
    /// Checks the object (HEAD) against the row and moves `PENDING` to `UPLOADED` (ENG-342).
    pub async fn confirm_file_upload(
        &self,
        id: &str,
        user_id: &str,
    ) -> Result<ConfirmFileUpload, AppError> {
        let f = self.owned(id, user_id).await?;
        if is_confirmed(f.status) {
            return Ok(f);
        }
        if f.status != FileStatus::Pending {
            return Err(file_unavailable());
        }
        let info = match self.storage.head(&f.storage_key).await {
            Ok(info) => info,
            Err(StorageError::NotFound) => return Err(file_mismatch()),
            Err(e) => return Err(AppError::internal(e)),
        };
        if info.size as i64 != f.size || info.content_type != f.content_type {
            return Err(file_mismatch());
        }
        let won = self
            .repo
            .mark_uploaded(self.db.conn(), id, user_id, &info.etag, self.clock.now())
            .await?;
        let cur = self.owned(id, user_id).await?;
        if !won && !is_confirmed(cur.status) {
            return Err(file_unavailable());
        }
        Ok(cur)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: confirm_file_upload HEAD mismatch, missing object, already confirmed, lost race"]
    fn confirm_file_upload_rules() {}
}
