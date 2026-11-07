//! The consent rules (Go `biz/consents.go`, ACC-25..27): the current versions, the check of an
//! accepted pair and whether a member holds the current consent. [`ConsentProvider`] needs neither
//! the members nor the guards, so the users module consumes it without building the auth module
//! (`adapters/users_auth.rs`).

use std::sync::Arc;

use rb_infra_cache::Cache;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::ConsentDocument;
use rb_kernel_db::Db;

use super::{Legal, LegalVersions, Repository};
use crate::domain::{CONSENT_CACHE_TTL, consent_cache_key, consent_outdated, consent_required};

/// Answers whether a member holds the current Terms and Privacy (Go `consents`, `port.ConsentChecker`).
pub struct ConsentProvider {
    repo: Arc<dyn Repository>,
    db: Db,
    cache: Arc<dyn Cache>,
    legal: Arc<dyn Legal>,
}

impl ConsentProvider {
    pub(crate) fn new(
        repo: Arc<dyn Repository>,
        db: Db,
        cache: Arc<dyn Cache>,
        legal: Arc<dyn Legal>,
    ) -> Self {
        Self {
            repo,
            db,
            cache,
            legal,
        }
    }

    /// The versions a member must hold now.
    pub async fn current(&self) -> Result<LegalVersions, AppError> {
        self.legal.consent_versions().await
    }

    /// Refuses a missing pair (`CONSENT_REQUIRED`) or one that is not the current pair
    /// (`CONSENT_OUTDATED`).
    pub async fn assert_current(&self, v: Option<&LegalVersions>) -> Result<(), AppError> {
        let Some(v) = v else {
            return Err(consent_required());
        };
        if *v != self.current().await? {
            return Err(consent_outdated());
        }
        Ok(())
    }

    /// Whether the member accepted the current Terms and Privacy; a yes is cached for
    /// [`CONSENT_CACHE_TTL`].
    pub async fn has(&self, user_id: &str) -> Result<bool, AppError> {
        let cur = self.current().await?;
        let key = consent_cache_key(user_id, &cur.terms, &cur.privacy);
        if let Ok(Some(_)) = self.cache.get(&key).await {
            return Ok(true);
        }
        let terms = self
            .repo
            .has_consent(
                self.db.conn(),
                user_id,
                ConsentDocument::Terms.as_str(),
                &cur.terms,
            )
            .await?;
        if !terms {
            return Ok(false);
        }
        let privacy = self
            .repo
            .has_consent(
                self.db.conn(),
                user_id,
                ConsentDocument::Privacy.as_str(),
                &cur.privacy,
            )
            .await?;
        if privacy && let Err(e) = self.cache.set(&key, b"1", CONSENT_CACHE_TTL).await {
            tracing::warn!(error = %e, "auth: consent not cached");
        }
        Ok(privacy)
    }

    /// The consent guard of member operations (Go `port.ConsentGuard`): 403 `CONSENT_REQUIRED`
    /// unless the member holds the current consent.
    pub async fn require(&self, user_id: &str) -> Result<(), AppError> {
        if self.has(user_id).await? {
            Ok(())
        } else {
            Err(consent_required())
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: assert_current answers CONSENT_REQUIRED without a pair and CONSENT_OUTDATED on a stale one"]
    fn assert_current_rules() {}

    #[test]
    #[ignore = "test ticket: unit: has caches a yes for 5 minutes under the versions and never caches a no"]
    fn has_caches_yes() {}
}
