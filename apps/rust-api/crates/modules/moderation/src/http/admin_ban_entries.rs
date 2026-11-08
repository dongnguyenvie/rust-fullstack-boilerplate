//! `adminBanEntries`: `GET /v1/admin/moderation/ban-entries` (MOD-21).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::{BanEntryBody, ModerationPageInfo, invalid};
use crate::app::UseCases;

const FIRST_MAX: i64 = 100;

// The query of `adminBanEntries`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AdminBanEntriesQuery {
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

// The response of `adminBanEntries`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = PageBanEntry)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageBanEntryBody {
    #[schema(nullable = true)]
    data: Vec<BanEntryBody>,
    #[schema(inline)]
    page_info: ModerationPageInfo,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/ban-entries",
    operation_id = "adminBanEntries",
    tag = "admin-moderation",
    summary = "The ban list: hash prefixes only, newest first (MOD-21)",
    security(("adminBearer" = [])),
    params(AdminBanEntriesQuery),
    responses((status = 200, description = "OK", body = PageBanEntryBody))
)]
pub(super) async fn admin_ban_entries(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Query(q): Query<AdminBanEntriesQuery>,
) -> HttpResult<Json<PageBanEntryBody>> {
    cases.require(&admin, PermissionKey::BanListRead)?;
    if !(1..=FIRST_MAX).contains(&q.first) {
        return Err(invalid("query.first", "expected number between 1 and 100").into());
    }
    let page = cases
        .admin_ban_entries(PageInput {
            first: q.first,
            after: q.after,
        })
        .await?;
    Ok(Json(PageBanEntryBody {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: ModerationPageInfo {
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
    #[ignore = "test ticket: http: GET /v1/admin/moderation/ban-entries answers its contract and the problem codes"]
    fn admin_ban_entries_http() {}
}
