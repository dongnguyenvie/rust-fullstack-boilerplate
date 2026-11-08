use std::collections::BTreeMap;

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::FileFeatureType;

use super::{UploadRequest, UseCases};
use crate::domain::errors::{photo_invalid, photos_max};
use crate::domain::{PHOTO_MAX_BYTES, PHOTO_UPLOAD_NAME, PHOTOS_MAX, extension_of};

/// What `createPhotoUpload` takes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CreatePhotoUploadInput {
    pub content_type: String,
    pub size_bytes: i64,
}

/// What `createPhotoUpload` returns (Go `biz.MediaUpload`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CreatePhotoUpload {
    pub upload_id: String,
    pub url: String,
    pub headers: BTreeMap<String, String>,
    pub expires_at: DateTime<Utc>,
}

impl UseCases {
    /// Step 1 of an upload: a presigned PUT for a new photo when the gallery has room (PHO-1..3).
    pub async fn create_photo_upload(
        &self,
        user_id: &str,
        input: CreatePhotoUploadInput,
    ) -> Result<CreatePhotoUpload, AppError> {
        let ext = extension_of(&input.content_type);
        let (Some(ext), true) = (ext, (1..=PHOTO_MAX_BYTES).contains(&input.size_bytes)) else {
            return Err(photo_invalid());
        };
        if self.repo.count_active(self.db.conn(), user_id).await? >= PHOTOS_MAX {
            return Err(photos_max());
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
                    feature_type: FileFeatureType::ProfilePhoto,
                },
            )
            .await?;
        Ok(CreatePhotoUpload {
            upload_id: slot.file_id,
            url: slot.url,
            headers: slot.headers,
            expires_at: slot.expires_at,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: create_photo_upload refuses a bad type or size (PHOTO_INVALID) and a full gallery (PHOTOS_MAX)"]
    fn create_photo_upload_rules() {}
}
