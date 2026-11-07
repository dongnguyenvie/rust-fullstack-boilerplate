use rb_kernel_core::AppError;
use rb_kernel_core::enums::DevicePlatform;

use super::UseCases;
use crate::domain::{
    Maintenance, is_below, is_below_minimum, is_maintenance_active, maintenance_view,
};

/// What a client learns at cold start (APP-21).
#[derive(Debug, Clone, PartialEq)]
pub struct Status {
    pub force_update: bool,
    pub soft_update: bool,
    pub maintenance: Maintenance,
    pub store_url: Option<String>,
}

impl UseCases {
    /// The public status for a platform and build version; without a platform nothing is forced
    /// and there is no store link.
    pub async fn app_status(
        &self,
        platform: Option<DevicePlatform>,
        version: &str,
    ) -> Result<Status, AppError> {
        let settings = self.settings().await?;
        // Read the clock once per run (ENG-598).
        let now = self.clock.now();
        let force = platform.is_some_and(|p| is_below_minimum(&settings, p, version));
        let mut status = Status {
            force_update: force,
            soft_update: false,
            maintenance: maintenance_view(&settings, is_maintenance_active(&settings, now)),
            store_url: None,
        };
        let (latest, store_url): (Option<&str>, &Option<String>) = match platform {
            Some(DevicePlatform::Ios) => (
                settings.latest_version_ios.as_deref(),
                &settings.store_url_ios,
            ),
            Some(DevicePlatform::Android) => (
                settings.latest_version_android.as_deref(),
                &settings.store_url_android,
            ),
            Some(DevicePlatform::Web) | None => return Ok(status),
        };
        status.soft_update = !force && is_below(version, latest);
        status.store_url = store_url.clone();
        Ok(status)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: below minimum forces, below latest softens, WEB and no platform do neither"]
    fn status_rules() {}

    #[test]
    #[ignore = "test ticket: unit: maintenance is active until its end time, with the clock fixed"]
    fn maintenance_window() {}
}
