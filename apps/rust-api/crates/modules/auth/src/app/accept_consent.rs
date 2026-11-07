use rb_kernel_core::enums::ConsentDocument;
use rb_kernel_core::{AppError, ids};
use rb_mod_auth_port::ClientMeta;

use super::{LegalVersions, UseCases};
use crate::domain::{Consent, non_empty};

impl UseCases {
    /// Records the member's acceptance of the current Terms and Privacy (Go `AcceptConsent`,
    /// ACC-25..27): a missing or stale pair is refused.
    pub async fn accept_consent(
        &self,
        user_id: &str,
        versions: &LegalVersions,
        meta: &ClientMeta,
    ) -> Result<(), AppError> {
        self.consents.assert_current(Some(versions)).await?;
        let now = self.clock.now();
        let row = |document: ConsentDocument, version: &str| Consent {
            id: ids::new_string(),
            user_id: user_id.to_owned(),
            document: document.as_str().to_owned(),
            version: version.to_owned(),
            accepted_at: now,
            ip: non_empty(&meta.ip),
            user_agent: non_empty(&meta.user_agent),
            platform: None,
            app_version: None,
            created_at: now,
        };
        let rows = [
            row(ConsentDocument::Terms, &versions.terms),
            row(ConsentDocument::Privacy, &versions.privacy),
        ];
        let mut tx = self.db.begin().await?;
        self.repo.create_consents(tx.conn(), &rows).await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: acceptConsent writes a TERMS and a PRIVACY row; a stale pair is CONSENT_OUTDATED"]
    fn accept_consent_rules() {}
}
