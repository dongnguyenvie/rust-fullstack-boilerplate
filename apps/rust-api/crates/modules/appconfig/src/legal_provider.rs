//! The [`Legal`] provider: the port trait implemented on the consent versions use case.

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_appconfig_port::{ConsentVersions, Legal};

use crate::app::UseCases;

pub(crate) struct LegalProvider {
    cases: Arc<UseCases>,
}

impl LegalProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }
}

#[async_trait]
impl Legal for LegalProvider {
    async fn consent_versions(&self) -> Result<ConsentVersions, AppError> {
        let c = self.cases.consent_versions().await?;
        Ok(ConsentVersions {
            terms: c.terms,
            privacy: c.privacy,
        })
    }
}
