use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::Settings;

impl UseCases {
    /// The settings as the console sees them (Go `CurrentAppConfig`).
    pub async fn admin_app_config(&self) -> Result<Settings, AppError> {
        self.settings().await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: admin_app_config returns the cached settings row, created with defaults on first read"]
    fn admin_app_config_reads() {}
}
