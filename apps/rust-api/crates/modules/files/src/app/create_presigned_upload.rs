use std::collections::BTreeMap;
use std::time::Duration;

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::{FileFeatureType, FileStatus};

use super::UseCases;
use crate::domain::File;
use crate::domain::errors::file_invalid;
use crate::domain::file::{
    DEFAULT_TTL_SECS, PHOTO_TYPES, UPLOAD_MAX_BYTES, can_be_public, is_accepted_type,
    is_photo_feature, key_folder, max_bytes, safe_ext,
};

/// What `createPresignedUpload` takes (Go `biz.PresignInput`).
#[derive(Debug, Clone)]
pub struct PresignInput {
    pub filename: String,
    pub folder: String,
    pub content_type: String,
    pub file_size: i64,
    pub feature_type: FileFeatureType,
    pub is_public: bool,
    /// Seconds; 0 when the request gave none.
    pub expires_in: i64,
}

/// What `createPresignedUpload` returns (Go `biz.Presigned`).
#[derive(Debug, Clone)]
pub struct Presigned {
    pub file: File,
    pub upload_url: String,
    pub method: String,
    pub headers: BTreeMap<String, String>,
    pub expires_in: i64,
    pub expires_at: DateTime<Utc>,
}

impl UseCases {
    /// Presigns a direct upload and records the `PENDING` row (ENG-342).
    pub async fn create_presigned_upload(
        &self,
        user_id: &str,
        input: PresignInput,
    ) -> Result<Presigned, AppError> {
        if !is_accepted_type(&input.content_type)
            || input.file_size < 1
            || input.file_size > UPLOAD_MAX_BYTES
        {
            return Err(file_invalid());
        }
        let feature = input.feature_type;
        if is_photo_feature(feature) && input.file_size > max_bytes(feature) {
            return Err(file_invalid());
        }
        if is_photo_feature(feature) && !PHOTO_TYPES.contains(&input.content_type.as_str()) {
            return Err(file_invalid());
        }
        let is_public = input.is_public && can_be_public(feature);

        let mut ttl = if self.presign_ttl.is_zero() {
            Duration::from_secs(DEFAULT_TTL_SECS as u64)
        } else {
            self.presign_ttl
        };
        if input.expires_in > 0 {
            ttl = Duration::from_secs(input.expires_in as u64);
        }
        let id = rb_kernel_core::ids::new_string();
        let key = format!(
            "{}/{id}{}",
            key_folder(user_id, feature, &input.folder),
            safe_ext(&input.filename)
        );
        let put = self
            .storage
            .presign_put(&key, &input.content_type, input.file_size as u64, ttl)
            .await
            .map_err(AppError::internal)?;
        let now = self.clock.now();
        let file = File {
            id,
            owner_user_id: user_id.to_string(),
            storage_key: key,
            bucket: self.storage.bucket().to_string(),
            original_name: input.filename,
            content_type: input.content_type,
            size: input.file_size,
            folder: (!input.folder.is_empty()).then_some(input.folder),
            feature_type: feature,
            is_public,
            status: FileStatus::Pending,
            etag: None,
            created_at: now,
            updated_at: now,
        };
        self.repo.create(self.db.conn(), &file).await?;
        Ok(Presigned {
            file,
            upload_url: put.url,
            method: put.method,
            headers: put.headers,
            expires_in: ttl.as_secs() as i64,
            expires_at: put.expires_at,
        })
    }
}

#[cfg(test)]
mod tests {
    use rb_kernel_core::codes;
    use rb_kernel_core::enums::{FileFeatureType, FileStatus};

    use super::PresignInput;
    use crate::app::testing::Harness;
    use crate::domain::file::{PHOTO_MAX_BYTES, SUPPORT_SCREENSHOT_MAX_BYTES};

    fn input(feature: FileFeatureType, content_type: &str, size: i64) -> PresignInput {
        PresignInput {
            filename: "My Photo.JPG".into(),
            folder: String::new(),
            content_type: content_type.into(),
            file_size: size,
            feature_type: feature,
            is_public: true,
            expires_in: 0,
        }
    }

    #[tokio::test]
    async fn create_presigned_upload_rules() {
        let Some(h) = Harness::with_db() else { return };
        let u = h.owner().await;
        let c = &h.cases;
        let invalid = |e: rb_kernel_core::AppError| {
            assert_eq!((e.status(), e.code()), (400, codes::FILE_INVALID));
        };

        // content types and sizes
        invalid(
            c.create_presigned_upload(&u, input(FileFeatureType::ChatPhoto, "text/plain", 10))
                .await
                .unwrap_err(),
        );
        invalid(
            c.create_presigned_upload(&u, input(FileFeatureType::ChatPhoto, "image/png", 0))
                .await
                .unwrap_err(),
        );
        // caps by feature: 10 MiB for photos, 5 MiB for a support screenshot
        c.create_presigned_upload(
            &u,
            input(FileFeatureType::ChatPhoto, "image/png", PHOTO_MAX_BYTES),
        )
        .await
        .unwrap();
        invalid(
            c.create_presigned_upload(
                &u,
                input(FileFeatureType::ChatPhoto, "image/png", PHOTO_MAX_BYTES + 1),
            )
            .await
            .unwrap_err(),
        );
        c.create_presigned_upload(
            &u,
            input(
                FileFeatureType::SupportScreenshot,
                "image/png",
                SUPPORT_SCREENSHOT_MAX_BYTES,
            ),
        )
        .await
        .unwrap();
        invalid(
            c.create_presigned_upload(
                &u,
                input(
                    FileFeatureType::SupportScreenshot,
                    "image/png",
                    SUPPORT_SCREENSHOT_MAX_BYTES + 1,
                ),
            )
            .await
            .unwrap_err(),
        );

        // key layout, PENDING row, public only for profile photos, ttl
        let mut i = input(FileFeatureType::ProfilePhoto, "image/jpeg", 1000);
        i.folder = "avatars".into();
        let p = c.create_presigned_upload(&u, i).await.unwrap();
        assert_eq!(p.file.status, FileStatus::Pending);
        assert!(p.file.is_public, "a profile photo may be public");
        assert_eq!(
            p.file.storage_key,
            format!("files/{u}/profile_photo/avatars/{}.JPG", p.file.id)
        );
        assert_eq!(p.method, "PUT");
        assert_eq!(p.expires_in, 600, "the configured ttl");
        assert!(p.upload_url.contains(&p.file.storage_key));
        let stored = h.cases.owned(&p.file.id, &u).await.unwrap();
        assert_eq!(stored.size, 1000);
        assert_eq!(stored.folder.as_deref(), Some("avatars"));

        let chat = c
            .create_presigned_upload(&u, input(FileFeatureType::ChatPhoto, "image/jpeg", 1000))
            .await
            .unwrap();
        assert!(!chat.file.is_public, "only profile photos can be public");
        let mut i = input(FileFeatureType::ChatPhoto, "image/jpeg", 1000);
        i.expires_in = 60;
        assert_eq!(
            c.create_presigned_upload(&u, i).await.unwrap().expires_in,
            60,
            "a request ttl overrides the default"
        );
    }
}
