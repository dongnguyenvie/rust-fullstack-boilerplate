//! `appStatus`: `GET /v1/app/status`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::{Maintenance, PlatformParam};
use crate::app::UseCases;

// The query of `appStatus`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AppStatusQuery {
    #[param(inline)]
    platform: Option<PlatformParam>,
    /// Build version, major.minor.patch
    #[param(max_length = 32)]
    version: Option<String>,
}

#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[serde(rename_all = "camelCase")]
pub struct AppStatusOutputBody {
    /// The client is below the minimum version: block everything with an update screen (APP-22)
    force_update: bool,
    /// Below the latest version but still supported: dismissible banner (APP-23)
    soft_update: bool,
    maintenance: Maintenance,
    #[schema(required = true)]
    store_url: Option<String>,
}

#[utoipa::path(
    get,
    path = "/app/status",
    operation_id = "appStatus",
    tag = "appconfig",
    summary = "Update and maintenance status of a client build (public)",
    params(AppStatusQuery),
    responses((status = 200, description = "OK", body = AppStatusOutputBody))
)]
pub(super) async fn app_status(
    State(cases): State<Arc<UseCases>>,
    Query(q): Query<AppStatusQuery>,
) -> HttpResult<Json<AppStatusOutputBody>> {
    let version = q.version.unwrap_or_default();
    let st = cases
        .app_status(q.platform.map(Into::into), &version)
        .await?;
    Ok(Json(AppStatusOutputBody {
        force_update: st.force_update,
        soft_update: st.soft_update,
        maintenance: st.maintenance.into(),
        store_url: st.store_url,
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/app/status answers the Go shape; an unknown platform is 422 VALIDATION_FAILED"]
    fn app_status_http() {}
}
