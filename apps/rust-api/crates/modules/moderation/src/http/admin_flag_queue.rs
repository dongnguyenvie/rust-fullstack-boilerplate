//! `adminFlagQueue`: `GET /v1/admin/moderation/flags` (MOD-39).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, PageInfoBody, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::queue_schemas::{FlagItemBody, FlagTypeChoice};
use super::schemas::invalid;
use crate::app::UseCases;

const FIRST_MAX: i64 = 100;

// The query of `adminFlagQueue`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AdminFlagQueueQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
    #[serde(default, rename = "type")]
    #[param(schema_with = type_schema)]
    r#type: Option<FlagTypeChoice>,
}

fn type_schema() -> utoipa::openapi::Object {
    use utoipa::openapi::schema::{ObjectBuilder, SchemaType, Type};
    ObjectBuilder::new()
        .schema_type(SchemaType::Type(Type::String))
        .enum_values(Some(["RATE_LIMITED", "AUTO_HIDDEN"]))
        .build()
}

fn default_first() -> i64 {
    20
}

// The response of `adminFlagQueue`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = PageFlagItem)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageFlagItemBody {
    #[schema(nullable = true)]
    data: Vec<FlagItemBody>,
    page_info: PageInfoBody,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/flags",
    operation_id = "adminFlagQueue",
    tag = "admin-moderation",
    summary = "Unresolved automatic flags, urgent first (MOD-39)",
    security(("adminBearer" = [])),
    params(AdminFlagQueueQuery),
    responses((status = 200, description = "OK", body = PageFlagItemBody))
)]
pub(super) async fn admin_flag_queue(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Query(q): Query<AdminFlagQueueQuery>,
) -> HttpResult<Json<PageFlagItemBody>> {
    cases.require(&admin, PermissionKey::FlagReview)?;
    if !(1..=FIRST_MAX).contains(&q.first) {
        return Err(invalid("query.first", "expected number between 1 and 100").into());
    }
    let page = cases
        .admin_flag_queue(
            q.r#type.map_or("", FlagTypeChoice::as_str),
            PageInput {
                first: q.first,
                after: q.after,
            },
        )
        .await?;
    Ok(Json(PageFlagItemBody {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/moderation/flags answers its contract and the problem codes"]
    fn admin_flag_queue_http() {}
}
