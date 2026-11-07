use rb_kernel_core::AppError;
use rb_kernel_core::enums::LegalDocumentType;

use super::UseCases;
use crate::domain::{UNPUBLISHED_LEGAL_VERSION, Version};

/// The Terms and Privacy versions a member must have accepted (ACC-25..27).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Consents {
    pub terms: String,
    pub privacy: String,
}

impl UseCases {
    /// The versions a member must accept; before the first publish both are `"1"`.
    pub async fn consent_versions(&self) -> Result<Consents, AppError> {
        let versions = self.legal_versions().await?;
        let find = |t: LegalDocumentType| {
            versions
                .iter()
                .find(|v: &&Version| v.doc_type == t)
                .and_then(|v| v.version.clone())
                .unwrap_or_else(|| UNPUBLISHED_LEGAL_VERSION.to_owned())
        };
        Ok(Consents {
            terms: find(LegalDocumentType::Terms),
            privacy: find(LegalDocumentType::Privacy),
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: unpublished types report version 1"]
    fn unpublished_is_one() {}
}
