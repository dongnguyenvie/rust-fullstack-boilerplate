//! `myModerationNotices`: `GET /v1/moderation/notices` (MOD-33).

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Serialize;
use utoipa::ToSchema;

use crate::app::UseCases;

// The only kind of notice.
#[derive(Debug, Clone, Copy, Serialize, ToSchema)]
pub enum NoticeType {
    #[serde(rename = "WARN")]
    Warn,
}

// A warning the member has not acknowledged.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = Notice)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NoticeBody {
    id: String,
    #[schema(inline)]
    r#type: NoticeType,
    created_at: DateTime<Utc>,
}

// The response of `myModerationNotices`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = NoticesOutput)]
#[serde(deny_unknown_fields)]
pub struct NoticesOutputBody {
    #[schema(nullable = true)]
    notices: Vec<NoticeBody>,
}

#[utoipa::path(
    get,
    path = "/moderation/notices",
    operation_id = "myModerationNotices",
    tag = "moderation",
    summary = "Warning notices not yet acknowledged, oldest first (MOD-33)",
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = NoticesOutputBody))
)]
pub(super) async fn my_moderation_notices(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
) -> HttpResult<Json<NoticesOutputBody>> {
    let rows = cases.my_moderation_notices(&m.user_id).await?;
    Ok(Json(NoticesOutputBody {
        notices: rows
            .into_iter()
            .map(|a| NoticeBody {
                id: a.id,
                r#type: NoticeType::Warn,
                created_at: a.created_at,
            })
            .collect(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/moderation/notices answers its contract and the problem codes"]
    fn my_moderation_notices_http() {}
}
