use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::FileFeatureType;

use super::{UploadRequest, UseCases};
use crate::domain::errors::photo_unsupported;
use crate::domain::{PHOTO_MAX_BYTES, PHOTO_UPLOAD_NAME, extension_of};

/// What `createChatPhotoUpload` takes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CreateChatPhotoUploadInput {
    pub content_type: String,
    pub size_bytes: i64,
}

/// A presigned PUT for a chat photo.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChatUploadSlot {
    pub upload_id: String,
    pub upload_url: String,
    pub expires_at: DateTime<Utc>,
}

impl UseCases {
    /// CHA-7 step 1: a presigned PUT for a private chat photo.
    pub async fn create_chat_photo_upload(
        &self,
        user_id: &str,
        input: CreateChatPhotoUploadInput,
    ) -> Result<ChatUploadSlot, AppError> {
        let ext = extension_of(&input.content_type).ok_or_else(photo_unsupported)?;
        if input.size_bytes < 1 || input.size_bytes > PHOTO_MAX_BYTES {
            return Err(photo_unsupported());
        }
        let slot = self
            .consumers
            .files
            .presign(
                user_id,
                UploadRequest {
                    filename: format!("{PHOTO_UPLOAD_NAME}.{ext}"),
                    content_type: input.content_type,
                    size: input.size_bytes,
                    feature_type: FileFeatureType::ChatPhoto,
                },
            )
            .await?;
        Ok(ChatUploadSlot {
            upload_id: slot.file_id,
            upload_url: slot.url,
            expires_at: slot.expires_at,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: create_chat_photo_upload refuses other types and sizes outside 1..10 MiB with PHOTO_UNSUPPORTED"]
    fn create_chat_photo_upload_rules() {}
}
