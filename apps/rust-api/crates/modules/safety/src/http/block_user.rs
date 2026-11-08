//! `blockUser`: `POST /v1/safety/blocks` (SAF-1..7).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::{AppError, ids};
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{SafetyOkOutputBody, uuid_error};
use crate::app::UseCases;

// The member to block.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = BlockUserInput)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BlockUserInputBody {
    #[schema(format = Uuid)]
    user_id: String,
}

#[utoipa::path(
    post,
    path = "/safety/blocks",
    operation_id = "blockUser",
    tag = "safety",
    summary = "Blocks a member; idempotent, no unblock (SAF-1..7)",
    request_body = BlockUserInputBody,
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = SafetyOkOutputBody))
)]
pub(super) async fn block_user(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    Json(body): Json<BlockUserInputBody>,
) -> HttpResult<Json<SafetyOkOutputBody>> {
    if !ids::valid(&body.user_id) {
        return Err(AppError::validation([uuid_error("body.userId")]).into());
    }
    cases.block_user(&m.user_id, &body.user_id).await?;
    Ok(Json(SafetyOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/safety/blocks answers {ok:true} (also on a repeat), 400 INVALID_TARGET on yourself, 404 on an unknown member, 422 on a non-uuid userId, 401 without a session"]
    fn block_user_http() {}
}
