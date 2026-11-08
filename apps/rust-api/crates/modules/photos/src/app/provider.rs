//! The provider other modules consume through `rb_mod_photos_port` (Go `port.Adapter`, `Export`);
//! `rb_app` adapts it to each consumer's own trait (ENG-583).

use std::collections::HashMap;
use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_mod_photos_port::{AdminPhoto, Export, ExportBody, ExportPhoto, SourcePhoto};

use super::UseCases;
use crate::domain::ADMIN_PHOTO_URL_TTL;

/// First photos, the console's gallery, moderation's live photos and the data export.
pub struct PhotosProvider {
    cases: Arc<UseCases>,
}

/// The extension of an exported original (Go `exportExt`).
fn export_ext(content_type: &str) -> &'static str {
    match content_type {
        "image/png" => "png",
        "image/webp" => "webp",
        _ => "jpg",
    }
}

impl PhotosProvider {
    pub fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// The URL of the first live photo by member id, in one batch; a member without one is absent
    /// (PHO-12).
    pub async fn first_photo_urls(
        &self,
        user_ids: &[String],
    ) -> Result<HashMap<String, String>, AppError> {
        let ids: Vec<String> = user_ids
            .iter()
            .filter(|i| rb_kernel_core::ids::valid(i))
            .cloned()
            .collect();
        let mut out = HashMap::new();
        if ids.is_empty() {
            return Ok(out);
        }
        let rows = self
            .cases
            .repo
            .first_photos(self.cases.db.conn(), &ids)
            .await?;
        for r in rows {
            let v = self.cases.view(&r).await?;
            out.insert(r.user_id, v.url);
        }
        Ok(out)
    }

    /// The member's live photos as moderation reads them (Go `LivePhotos`).
    pub async fn live_photos(&self, user_id: &str) -> Result<Vec<SourcePhoto>, AppError> {
        let rows = self.all(user_id).await?;
        Ok(rows
            .into_iter()
            .filter(|p| p.deleted_at.is_none())
            .map(|p| SourcePhoto {
                id: p.id,
                position: p.position,
                moderation_status: "APPROVED".to_owned(),
                key: p.storage_key,
                bucket: p.bucket,
            })
            .collect())
    }

    /// The member's photos for the console detail, removed ones included (Go `AdminPhotos`).
    pub async fn admin_photos(&self, user_id: &str) -> Result<Vec<AdminPhoto>, AppError> {
        let rows = self.all(user_id).await?;
        let mut out = Vec::with_capacity(rows.len());
        for p in rows {
            let url = if p.deleted_at.is_none() {
                match self.cases.url_of(&p.storage_key, ADMIN_PHOTO_URL_TTL).await {
                    Ok(u) => Some(u),
                    Err(err) => {
                        tracing::warn!(photo_id = %p.id, error = %err, "photos: signing a photo for the console failed");
                        None
                    }
                }
            } else {
                None
            };
            out.push(AdminPhoto {
                id: p.id,
                position: p.position,
                url,
                deleted_at: p.deleted_at,
                created_at: p.created_at,
            });
        }
        Ok(out)
    }

    /// The photos' rows and original files of the data export (ACC-141).
    pub async fn export(&self, user_id: &str) -> Result<Export, AppError> {
        let rows = self
            .cases
            .repo
            .active_photos(self.cases.db.conn(), user_id)
            .await?;
        let mut out = Export::default();
        for p in rows {
            let body = self
                .cases
                .storage
                .get(&p.storage_key)
                .await
                .map_err(AppError::internal)?;
            out.bodies.push(ExportBody {
                name: format!(
                    "photos/photo-{:02}.{}",
                    p.position + 1,
                    export_ext(&p.content_type)
                ),
                body,
            });
            out.photos.push(ExportPhoto {
                id: p.id,
                position: p.position,
                width: p.width,
                height: p.height,
                content_type: p.content_type,
                size_bytes: p.size_bytes,
                created_at: p.created_at,
                updated_at: p.updated_at,
            });
        }
        Ok(out)
    }

    async fn all(&self, user_id: &str) -> Result<Vec<crate::domain::Photo>, AppError> {
        if !rb_kernel_core::ids::valid(user_id) {
            return Ok(Vec::new());
        }
        Ok(self
            .cases
            .repo
            .all_photos(self.cases.db.conn(), user_id)
            .await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: first_photo_urls returns the position-0 live photo per member; export lists live photos with bodies"]
    fn photos_provider_repo() {}
}
