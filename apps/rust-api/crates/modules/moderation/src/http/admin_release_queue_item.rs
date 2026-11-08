//! `adminReleaseQueueItem`: `POST /v1/admin/moderation/claims/release` (MOD-12).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json};

use super::queue_schemas::ClaimInputBody;
use super::schemas::{ModerationOkOutputBody, invalid};
use crate::app::UseCases;

#[utoipa::path(
    post,
    path = "/admin/moderation/claims/release",
    operation_id = "adminReleaseQueueItem",
    tag = "admin-moderation",
    summary = "Drops the caller's own claim",
    request_body = ClaimInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ModerationOkOutputBody))
)]
pub(super) async fn admin_release_queue_item(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Json(body): Json<ClaimInputBody>,
) -> HttpResult<Json<ModerationOkOutputBody>> {
    if !ids::valid(&body.id) {
        return Err(invalid("body.id", "expected string to be RFC 9562 UUID").into());
    }
    cases
        .admin_release_queue_item(&admin.admin_id, body.r#type.as_str(), &body.id)
        .await?;
    Ok(Json(ModerationOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/claims/release answers its contract and the problem codes"]
    fn admin_release_queue_item_http() {}
}
