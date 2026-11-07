use rb_kernel_core::AppError;
use rb_kernel_core::enums::{LegalDocumentType, Locale};

use super::UseCases;
use crate::domain::{DEFAULT_LEGAL_LOCALE, LegalDocument};

impl UseCases {
    /// The current document in `locale`, falling back to English; `None` when none is published
    /// (APP-7).
    pub async fn legal_document(
        &self,
        doc_type: LegalDocumentType,
        locale: Locale,
    ) -> Result<Option<LegalDocument>, AppError> {
        let mut doc = self
            .repo
            .latest_legal(self.db.conn(), doc_type, locale)
            .await
            .map_err(AppError::internal)?;
        if doc.is_none() && locale != DEFAULT_LEGAL_LOCALE {
            doc = self
                .repo
                .latest_legal(self.db.conn(), doc_type, DEFAULT_LEGAL_LOCALE)
                .await
                .map_err(AppError::internal)?;
        }
        Ok(doc)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: a missing locale falls back to English, nothing published gives None"]
    fn locale_fallback() {}
}
