//! `adminCreateCampaign`: `POST /v1/admin/campaigns`.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, RequestContext};

use super::schemas::{AdminCampaignOutputBody, CampaignContent};
use crate::app::{AdminMeta, UseCases};

#[utoipa::path(
    post,
    path = "/admin/campaigns",
    operation_id = "adminCreateCampaign",
    tag = "admin-notifications",
    summary = "Create a draft campaign",
    security(("adminBearer" = [])),
    request_body = CampaignContent,
    responses((status = 201, description = "Created", body = AdminCampaignOutputBody))
)]
pub(super) async fn admin_create_campaign(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Json(body): Json<CampaignContent>,
) -> HttpResult<(StatusCode, Json<AdminCampaignOutputBody>)> {
    let meta = AdminMeta {
        ip: ctx.client.ip,
        user_agent: ctx.client.user_agent,
        request_id: ctx.request_id,
    };
    cases
        .permit(
            &admin,
            "adminCreateCampaign",
            PermissionKey::CampaignWrite,
            &meta,
        )
        .await?;
    let content = body.into_domain()?;
    let view = cases
        .admin_create_campaign(&admin.admin_id, content, meta)
        .await?;
    Ok((StatusCode::CREATED, Json(view.into())))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): http: POST /v1/admin/campaigns answers its contract and the problem codes"]
    fn admin_create_campaign_http() {}
}
