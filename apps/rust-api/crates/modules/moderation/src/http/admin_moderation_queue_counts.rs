//! `adminModerationQueueCounts`: `GET /v1/admin/moderation/counts` (MOD-92).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{AdminAuth, HttpResult, Json};

use super::queue_schemas::CountsOutputBody;
use crate::app::UseCases;

#[utoipa::path(
    get,
    path = "/admin/moderation/counts",
    operation_id = "adminModerationQueueCounts",
    tag = "admin-moderation",
    summary = "Queue counts for the admin home (MOD-92); any admin",
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = CountsOutputBody))
)]
pub(super) async fn admin_moderation_queue_counts(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
) -> HttpResult<Json<CountsOutputBody>> {
    let counts = cases.admin_moderation_queue_counts(&admin.admin_id).await?;
    Ok(Json(CountsOutputBody {
        counts: counts.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/moderation/counts answers its contract"]
    fn admin_moderation_queue_counts_http() {}
}
