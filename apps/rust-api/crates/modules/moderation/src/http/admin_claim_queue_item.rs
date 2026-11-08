//! `adminClaimQueueItem`: `POST /v1/admin/moderation/claims` (MOD-12).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json};

use super::queue_schemas::{ClaimInputBody, ClaimOutputBody};
use super::schemas::invalid;
use crate::app::UseCases;

#[utoipa::path(
    post,
    path = "/admin/moderation/claims",
    operation_id = "adminClaimQueueItem",
    tag = "admin-moderation",
    summary = "Takes or refreshes a 30-minute claim on a queue item (MOD-12)",
    request_body = ClaimInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ClaimOutputBody))
)]
pub(super) async fn admin_claim_queue_item(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Json(body): Json<ClaimInputBody>,
) -> HttpResult<Json<ClaimOutputBody>> {
    cases.require(&admin, PermissionKey::ReportResolve)?;
    if !ids::valid(&body.id) {
        return Err(invalid("body.id", "expected string to be RFC 9562 UUID").into());
    }
    let claim = cases
        .admin_claim_queue_item(&admin.admin_id, body.r#type.as_str(), &body.id)
        .await?;
    Ok(Json(ClaimOutputBody {
        claim: claim.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/claims answers its contract and the problem codes"]
    fn admin_claim_queue_item_http() {}
}
