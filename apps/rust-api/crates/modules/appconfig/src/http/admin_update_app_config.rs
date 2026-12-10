//! `adminUpdateAppConfig`: `PATCH /v1/admin/app-config`.

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, RequestContext, Sometimes};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{AdminAppConfigOutputBody, meta};
use crate::app::UseCases;
use crate::domain::SettingsChanges;

// The body of `adminUpdateAppConfig`: an omitted field is left as is, an explicit null clears it.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AdminUpdateAppConfigBody {
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    latest_version_android: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    latest_version_ios: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<bool>)]
    maintenance_enabled: Sometimes<bool>,
    #[serde(default)]
    #[schema(value_type = Option<DateTime<Utc>>)]
    maintenance_ends_at: Sometimes<DateTime<Utc>>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    maintenance_message_en: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    maintenance_message_vi: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    min_version_android: Sometimes<String>,
    /// major.minor.patch
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    min_version_ios: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    store_url_android: Sometimes<String>,
    #[serde(default)]
    #[schema(value_type = Option<String>)]
    store_url_ios: Sometimes<String>,
}

impl From<AdminUpdateAppConfigBody> for SettingsChanges {
    fn from(b: AdminUpdateAppConfigBody) -> Self {
        Self {
            min_version_ios: b.min_version_ios.into_patch(),
            min_version_android: b.min_version_android.into_patch(),
            latest_version_ios: b.latest_version_ios.into_patch(),
            latest_version_android: b.latest_version_android.into_patch(),
            store_url_ios: b.store_url_ios.into_patch(),
            store_url_android: b.store_url_android.into_patch(),
            // A null leaves the flag as it is.
            maintenance_enabled: b.maintenance_enabled.into_patch().flatten(),
            maintenance_message_en: b.maintenance_message_en.into_patch(),
            maintenance_message_vi: b.maintenance_message_vi.into_patch(),
            maintenance_ends_at: b.maintenance_ends_at.into_patch(),
        }
    }
}

#[utoipa::path(
    patch,
    path = "/admin/app-config",
    operation_id = "adminUpdateAppConfig",
    tag = "admin-appconfig",
    summary = "Change app settings",
    security(("adminBearer" = [])),
    request_body = AdminUpdateAppConfigBody,
    responses((status = 200, description = "OK", body = AdminAppConfigOutputBody))
)]
pub(super) async fn admin_update_app_config(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Json(body): Json<AdminUpdateAppConfigBody>,
) -> HttpResult<Json<AdminAppConfigOutputBody>> {
    let meta = meta(ctx);
    cases
        .require(
            &admin,
            &meta,
            "adminUpdateAppConfig",
            PermissionKey::AppConfigWrite,
        )
        .await?;
    let settings = cases
        .update_app_config(&admin.admin_id, body.into(), meta)
        .await?;
    Ok(Json(AdminAppConfigOutputBody {
        app_config: settings.into(),
    }))
}
