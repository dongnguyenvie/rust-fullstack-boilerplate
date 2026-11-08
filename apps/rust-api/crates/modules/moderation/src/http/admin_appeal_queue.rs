//! `adminAppealQueue`: `GET /v1/admin/moderation/appeals` (MOD-84).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, PageInfoBody, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::{AppealItemBody, AppealStatusChoice, invalid};
use crate::app::UseCases;

const FIRST_MAX: i64 = 100;

// The query of `adminAppealQueue`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct AdminAppealQueueQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
    /// Defaults to PENDING
    #[serde(default)]
    #[param(schema_with = status_schema)]
    status: Option<AppealStatusChoice>,
}

fn status_schema() -> utoipa::openapi::Object {
    use utoipa::openapi::schema::{ObjectBuilder, SchemaType, Type};
    ObjectBuilder::new()
        .schema_type(SchemaType::Type(Type::String))
        .enum_values(Some(["OVERTURNED", "PENDING", "UPHELD"]))
        .default(Some(serde_json::json!("PENDING")))
        .build()
}

fn default_first() -> i64 {
    20
}

// The response of `adminAppealQueue`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = PageAppealItem)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageAppealItemBody {
    #[schema(nullable = true)]
    data: Vec<AppealItemBody>,
    page_info: PageInfoBody,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/appeals",
    operation_id = "adminAppealQueue",
    tag = "admin-moderation",
    summary = "The appeal queue, oldest pending first (MOD-84)",
    security(("adminBearer" = [])),
    params(AdminAppealQueueQuery),
    responses((status = 200, description = "OK", body = PageAppealItemBody))
)]
pub(super) async fn admin_appeal_queue(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Query(q): Query<AdminAppealQueueQuery>,
) -> HttpResult<Json<PageAppealItemBody>> {
    cases.require(&admin, PermissionKey::ReportRead)?;
    if !(1..=FIRST_MAX).contains(&q.first) {
        return Err(invalid("query.first", "expected number between 1 and 100").into());
    }
    let status = q.status.map_or("PENDING", AppealStatusChoice::as_str);
    let page = cases
        .admin_appeal_queue(
            status,
            PageInput {
                first: q.first,
                after: q.after,
            },
        )
        .await?;
    Ok(Json(PageAppealItemBody {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/moderation/appeals answers its contract and the problem codes"]
    fn admin_appeal_queue_http() {}
}
