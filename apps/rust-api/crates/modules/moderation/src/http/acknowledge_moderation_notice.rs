//! `acknowledgeModerationNotice`: `POST /v1/moderation/notices/{id}/acknowledge` (MOD-37).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::ids;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::Deserialize;
use utoipa::IntoParams;

use super::schemas::{ModerationOkOutputBody, invalid};
use crate::app::UseCases;

// The path of `acknowledgeModerationNotice`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AcknowledgeModerationNoticePath {
    #[param(format = Uuid)]
    id: String,
}

#[utoipa::path(
    post,
    path = "/moderation/notices/{id}/acknowledge",
    operation_id = "acknowledgeModerationNotice",
    tag = "moderation",
    summary = "The member's OK on a notice (MOD-37)",
    params(AcknowledgeModerationNoticePath),
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = ModerationOkOutputBody))
)]
pub(super) async fn acknowledge_moderation_notice(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    Path(path): Path<AcknowledgeModerationNoticePath>,
) -> HttpResult<Json<ModerationOkOutputBody>> {
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    cases
        .acknowledge_moderation_notice(&m.user_id, &path.id)
        .await?;
    Ok(Json(ModerationOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/moderation/notices/{id}/acknowledge answers {ok:true} and 422 on a non-uuid id"]
    fn acknowledge_moderation_notice_http() {}
}
