//! `unsendMessage`: `POST /v1/messages/{messageId}/unsend`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::Deserialize;
use utoipa::IntoParams;

use super::schemas::check_uuid;
use super::send_message::ChatMessageOutputBody;
use crate::app::UseCases;

// The path of `unsendMessage`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct UnsendMessagePath {
    #[serde(rename = "messageId")]
    #[param(format = Uuid)]
    message_id: String,
}

#[utoipa::path(
    post,
    path = "/messages/{messageId}/unsend",
    operation_id = "unsendMessage",
    tag = "chats",
    summary = "CHA-90..92: own message, within 15 minutes; UNSEND_EXPIRED after",
    security(("memberBearer" = [])),
    params(UnsendMessagePath),
    responses((status = 200, description = "OK", body = ChatMessageOutputBody))
)]
pub(super) async fn unsend_message(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Path(path): Path<UnsendMessagePath>,
) -> HttpResult<Json<ChatMessageOutputBody>> {
    check_uuid("path.messageId", &path.message_id)?;
    let m = cases
        .unsend_message(&member.user_id, &path.message_id)
        .await?;
    Ok(Json(ChatMessageOutputBody { message: m.into() }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/messages/{messageId}/unsend answers its contract and the problem codes"]
    fn unsend_message_http() {}
}
