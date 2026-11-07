use rb_kernel_core::AppError;
use rb_kernel_core::enums::DataExportStatus;

use super::UseCases;
use super::exports::{export_expired, export_not_ready};
use crate::domain::jobs::EXPORT_DOWNLOAD_URL_TTL;
use crate::domain::not_found;

impl UseCases {
    /// ACC-143: a storage URL valid 5 minutes for the member's own, ready export.
    pub async fn download_data_export(&self, user_id: &str, id: &str) -> Result<String, AppError> {
        let row = self
            .exports_repo
            .find_export(self.db.conn(), id)
            .await?
            .filter(|r| r.user_id == user_id)
            .ok_or_else(not_found)?;
        if row.status == DataExportStatus::Expired.as_str()
            || row.expires_at.is_some_and(|t| t <= self.clock.now())
        {
            return Err(export_expired());
        }
        let key = match row.storage_key {
            Some(k) if row.status == DataExportStatus::Ready.as_str() => k,
            _ => return Err(export_not_ready()),
        };
        self.storage
            .presign_get(&key, EXPORT_DOWNLOAD_URL_TTL)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: download_data_export is NOT_FOUND for another member's or unknown id, EXPORT_EXPIRED when EXPIRED or past expires_at, EXPORT_NOT_READY when not READY, else a presigned GET of 5 minutes"]
    fn download_data_export_rules() {}
}
