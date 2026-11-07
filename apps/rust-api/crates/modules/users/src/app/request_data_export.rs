use rb_kernel_core::AppError;
use rb_kernel_core::enums::DataExportStatus;

use super::UseCases;
use super::exports::{DataExport, export_rate_limited};
use crate::domain::jobs::{BuildDataExportPayload, EXPORT_COOLDOWN_HOURS};

impl UseCases {
    /// ACC-140: one request per 24 hours; a failed one does not count. Queues the build.
    pub async fn request_data_export(&self, user_id: &str) -> Result<DataExport, AppError> {
        let now = self.clock.now();
        if let Some(last) = self
            .exports_repo
            .latest_counted_export(self.db.conn(), user_id)
            .await?
        {
            let retry_at = last.requested_at + chrono::TimeDelta::hours(EXPORT_COOLDOWN_HOURS);
            if retry_at > now {
                return Err(export_rate_limited(retry_at));
            }
        }
        let id = rb_kernel_core::ids::new_string();
        self.exports_repo
            .create_export(self.db.conn(), &id, user_id, now)
            .await?;
        self.enqueue_build_data_export(&BuildDataExportPayload {
            export_id: id.clone(),
        })
        .await?;
        tracing::info!(user_id, export_id = %id, "data_export_requested");
        Ok(DataExport {
            id,
            user_id: user_id.to_owned(),
            status: DataExportStatus::Pending.as_str().to_owned(),
            requested_at: now,
            ready_at: None,
            expires_at: None,
            storage_key: None,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: request_data_export answers EXPORT_RATE_LIMITED with retryAt within 24 hours of the last counted request (a FAILED one does not count), else inserts PENDING and enqueues users.build-data-export with id users.build-data-export:<id> and payload {exportId}"]
    fn request_data_export_rules() {}
}
