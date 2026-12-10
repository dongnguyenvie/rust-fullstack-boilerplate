//! `adminCampaigns`: `GET /v1/admin/campaigns`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, PageInfoBody, Query, RequestContext, ValidationFailed, validate_in,
};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::schemas::Campaign;
use crate::app::{AdminMeta, UseCases};

// The query of `adminCampaigns`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct AdminCampaignsQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    #[validate(range(min = 1, max = 100))]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
}

fn default_first() -> i64 {
    20
}

// The response of `adminCampaigns`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageCampaign {
    #[schema(nullable = true)]
    data: Vec<Campaign>,
    page_info: PageInfoBody,
}

#[utoipa::path(
    get,
    path = "/admin/campaigns",
    operation_id = "adminCampaigns",
    tag = "admin-notifications",
    summary = "Campaigns, newest first",
    security(("adminBearer" = [])),
    params(AdminCampaignsQuery),
    responses((status = 200, description = "OK", body = PageCampaign), ValidationFailed)
)]
pub(super) async fn admin_campaigns(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Query(q): Query<AdminCampaignsQuery>,
) -> HttpResult<Json<PageCampaign>> {
    cases
        .permit(
            &admin,
            "adminCampaigns",
            PermissionKey::CampaignWrite,
            &AdminMeta {
                ip: ctx.client.ip.clone(),
                user_agent: ctx.client.user_agent.clone(),
                request_id: ctx.request_id.clone(),
            },
        )
        .await?;
    validate_in("query", &q)?;
    let page = cases
        .admin_campaigns(PageInput {
            first: q.first,
            after: q.after,
        })
        .await?;
    Ok(Json(PageCampaign {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}
