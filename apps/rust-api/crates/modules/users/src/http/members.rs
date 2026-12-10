//! `members`: `GET /v1/members`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_http::{HttpResult, Json, PageInfoBody, Query, Valid, ValidationFailed};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::schemas::{ConsentedMember, MemberCard};
use crate::app::UseCases;

// The query of `members`: first / after (ACC-191) and an optional name filter.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct MembersQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 50, default = 20)]
    #[validate(range(min = 1, max = 50))]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
    /// Keeps the members whose first name contains it
    #[serde(default)]
    #[param(max_length = 100)]
    #[validate(length(max = 100))]
    query: Option<String>,
}

fn default_first() -> i64 {
    20
}

// The response of `members`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MemberDirectoryResponse {
    #[schema(nullable = true)]
    data: Vec<MemberCard>,
    page_info: PageInfoBody,
}

#[utoipa::path(
    get,
    path = "/members",
    operation_id = "members",
    tag = "users",
    summary = "Member directory",
    security(("memberBearer" = [])),
    params(MembersQuery),
    responses((status = 200, description = "OK", body = MemberDirectoryResponse), ValidationFailed)
)]
pub(super) async fn members(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    Valid(Query(q)): Valid<Query<MembersQuery>>,
) -> HttpResult<Json<MemberDirectoryResponse>> {
    let text = q.query.unwrap_or_default();
    let page = cases
        .members(
            &member.user_id,
            &text,
            PageInput {
                first: q.first,
                after: q.after,
            },
        )
        .await?;
    Ok(Json(MemberDirectoryResponse {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}
