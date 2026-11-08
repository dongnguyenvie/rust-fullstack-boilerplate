//! `adminCampaignPreview`: `GET /v1/admin/campaigns/{id}/preview`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, Query, RequestContext};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::CampaignLocaleChoice;
use crate::app::{AdminMeta, UseCases};

// The path of `adminCampaignPreview`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminCampaignPreviewPath {
    #[param(format = Uuid)]
    id: String,
}

// The query of `adminCampaignPreview`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AdminCampaignPreviewQuery {
    #[serde(default)]
    #[param(inline, default = "en")]
    locale: Option<CampaignLocaleChoice>,
}

// The response of `adminCampaignPreview`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct AdminCampaignPreviewOutputBody {
    subject: String,
    html: String,
}

#[utoipa::path(
    get,
    path = "/admin/campaigns/{id}/preview",
    operation_id = "adminCampaignPreview",
    tag = "admin-notifications",
    summary = "Rendered email of a campaign",
    security(("adminBearer" = [])),
    params(AdminCampaignPreviewPath, AdminCampaignPreviewQuery),
    responses((status = 200, description = "OK", body = AdminCampaignPreviewOutputBody))
)]
pub(super) async fn admin_campaign_preview(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminCampaignPreviewPath>,
    Query(q): Query<AdminCampaignPreviewQuery>,
) -> HttpResult<Json<AdminCampaignPreviewOutputBody>> {
    let meta = AdminMeta {
        ip: ctx.client.ip,
        user_agent: ctx.client.user_agent,
        request_id: ctx.request_id,
    };
    cases
        .permit(
            &admin,
            "adminCampaignPreview",
            PermissionKey::CampaignWrite,
            &meta,
        )
        .await?;
    let locale = q.locale.unwrap_or(CampaignLocaleChoice::En);
    let p = cases
        .admin_campaign_preview(&path.id, locale.as_str())
        .await?;
    Ok(Json(AdminCampaignPreviewOutputBody {
        subject: p.subject,
        html: p.html,
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/campaigns/{id}/preview answers its contract and the problem codes"]
    fn admin_campaign_preview_http() {}
}
