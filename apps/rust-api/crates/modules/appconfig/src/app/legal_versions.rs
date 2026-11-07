use rb_kernel_core::AppError;
use rb_kernel_core::enums::LegalDocumentType;

use super::UseCases;
use super::cache::{self, VERSIONS_KEY, VERSIONS_TTL};
use crate::domain::{DEFAULT_LEGAL_LOCALE, Version};

impl UseCases {
    /// The current version of each document type; the English document decides, both languages
    /// being published together (APP-8). Cached for five minutes.
    pub async fn legal_versions(&self) -> Result<Vec<Version>, AppError> {
        if let Some(hit) = cache::get::<Vec<Version>>(self.cache.as_ref(), VERSIONS_KEY).await {
            return Ok(hit);
        }
        let mut out = Vec::with_capacity(LegalDocumentType::ALL.len());
        for &doc_type in LegalDocumentType::ALL {
            let latest = self
                .repo
                .latest_legal(self.db.conn(), doc_type, DEFAULT_LEGAL_LOCALE)
                .await
                .map_err(AppError::internal)?;
            out.push(Version {
                doc_type,
                version: latest.as_ref().map(|d| d.version.clone()),
                published_at: latest.map(|d| d.published_at),
            });
        }
        cache::set(self.cache.as_ref(), VERSIONS_KEY, &out, VERSIONS_TTL).await;
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: one entry per type in enum order, None while unpublished, second call served from cache"]
    fn versions_per_type() {}
}
