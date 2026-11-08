//! `rb_mod_auth` consumes the current legal versions of the appconfig module (ENG-583).

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_appconfig::{AppConfigModule, LegalProvider};
use rb_mod_auth::{Legal, LegalVersions};

/// The appconfig `LegalProvider` as the auth module's [`Legal`].
pub struct AuthAppConfig {
    legal: Arc<LegalProvider>,
}

impl AuthAppConfig {
    pub fn new(deps: &Deps) -> Self {
        Self {
            legal: AppConfigModule::new(deps, Arc::new(super::AppConfigAdmin::new(deps))).legal(),
        }
    }
}

#[async_trait]
impl Legal for AuthAppConfig {
    async fn consent_versions(&self) -> Result<LegalVersions, AppError> {
        let v = self.legal.consent_versions().await?;
        Ok(LegalVersions {
            terms: v.terms,
            privacy: v.privacy,
        })
    }
}
