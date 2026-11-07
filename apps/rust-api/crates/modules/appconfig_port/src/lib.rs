//! `rb_mod_appconfig_port`: what other modules may use of the appconfig module (RB-1 Design,
//! Go `module/appconfig/port`). A consumer never depends on `rb_mod_appconfig`; it declares the
//! trait it needs in its own crate and `rb_app` adapts [`Legal`] to it (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;

/// The Terms and Privacy versions a member must have accepted (ACC-25..27).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ConsentVersions {
    pub terms: String,
    pub privacy: String,
}

/// The legal document versions a member must accept. Provided by appconfig
/// (`AppConfigModule::legal`).
#[async_trait]
pub trait Legal: Send + Sync {
    /// The current Terms and Privacy versions; `"1"` for a type with nothing published yet.
    async fn consent_versions(&self) -> Result<ConsentVersions, AppError>;
}
