use rb_kernel_core::AppError;
use rb_kernel_core::enums::FileFeatureType;
use rb_mod_files_port::FileRef;

use super::UseCases;
use crate::domain::invalid_attachment;

impl UseCases {
    /// APP-20b step 3: confirms the member's own `SUPPORT_SCREENSHOT` upload; any other file is
    /// `INVALID_ATTACHMENT`.
    pub async fn confirm_support_screenshot_upload(
        &self,
        user_id: &str,
        file_id: &str,
    ) -> Result<FileRef, AppError> {
        let f = self.files.get(file_id, user_id).await?;
        if f.feature_type != FileFeatureType::SupportScreenshot {
            return Err(invalid_attachment());
        }
        self.files.confirm(file_id, user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: confirmSupportScreenshotUpload refuses another feature with INVALID_ATTACHMENT"]
    fn confirm_support_screenshot_upload_rules() {}
}
