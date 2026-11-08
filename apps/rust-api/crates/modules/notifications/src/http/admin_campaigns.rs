//! `adminCampaigns`: `GET /v1/admin/campaigns`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::{AppError, FieldError, PageInput};
use rb_kernel_http::{AdminAuth, HttpResult, Json, Query, RequestContext};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::Campaign;
use crate::app::{AdminMeta, UseCases};

// The query of `adminCampaigns`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AdminCampaignsQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
}

fn default_first() -> i64 {
    20
}

// `pageInfo` of a page.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CampaignPageInfo {
    has_next_page: bool,
    has_previous_page: bool,
    #[schema(required = true)]
    start_cursor: Option<String>,
    #[schema(required = true)]
    end_cursor: Option<String>,
}

// The response of `adminCampaigns`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct PageCampaign {
    #[schema(nullable = true)]
    data: Vec<Campaign>,
    #[schema(inline)]
    page_info: CampaignPageInfo,
}

#[utoipa::path(
    get,
    path = "/admin/campaigns",
    operation_id = "adminCampaigns",
    tag = "admin-notifications",
    summary = "Campaigns, newest first",
    security(("adminBearer" = [])),
    params(AdminCampaignsQuery),
    responses((status = 200, description = "OK", body = PageCampaign))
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
    if !(1..=100).contains(&q.first) {
        return Err(AppError::validation([FieldError::new(
            "query.first",
            "expected number between 1 and 100",
        )])
        .into());
    }
    let page = cases
        .admin_campaigns(PageInput {
            first: q.first,
            after: q.after,
        })
        .await?;
    Ok(Json(PageCampaign {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: CampaignPageInfo {
            has_next_page: page.page_info.has_next_page,
            has_previous_page: page.page_info.has_previous_page,
            start_cursor: page.page_info.start_cursor,
            end_cursor: page.page_info.end_cursor,
        },
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/campaigns answers its contract and the problem codes"]
    fn admin_campaigns_http() {}
}
