use rb_kernel_core::AppError;
use rb_kernel_core::enums::FileFeatureType;
use rb_mod_files_port::{PresignRequest, UploadRef};

use super::UseCases;

/// What `createSupportScreenshotUpload` takes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScreenshotUploadInput {
    pub filename: String,
    pub content_type: String,
    pub file_size: i64,
}

impl UseCases {
    /// APP-20b step 1: a private presigned PUT; the feature is always `SUPPORT_SCREENSHOT`.
    pub async fn create_support_screenshot_upload(
        &self,
        user_id: &str,
        input: ScreenshotUploadInput,
    ) -> Result<UploadRef, AppError> {
        self.files
            .presign(
                user_id,
                PresignRequest {
                    filename: input.filename,
                    content_type: input.content_type,
                    file_size: input.file_size,
                    feature_type: FileFeatureType::SupportScreenshot,
                },
            )
            .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: createSupportScreenshotUpload presigns a SUPPORT_SCREENSHOT for the member"]
    fn create_support_screenshot_upload_rules() {}
}
