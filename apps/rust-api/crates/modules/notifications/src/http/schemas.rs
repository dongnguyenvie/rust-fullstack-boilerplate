//! DTOs shared by the operations of the module.

use serde::Serialize;
use utoipa::ToSchema;

use crate::domain::Preferences;

pub use rb_kernel_http::OkOutputBody;

/// Push toggles per notification type (NTF-13).
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPreferences {
    new_message: bool,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct NotificationPreferencesOutputBody {
    preferences: NotificationPreferences,
}

impl From<Preferences> for NotificationPreferencesOutputBody {
    fn from(p: Preferences) -> Self {
        Self {
            preferences: NotificationPreferences {
                new_message: p.new_message,
            },
        }
    }
}
