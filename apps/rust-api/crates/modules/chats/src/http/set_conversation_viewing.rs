//! `setConversationViewing`: `PUT /v1/conversations/{conversationId}/viewing`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use super::schemas::check_uuid;
use super::set_typing::ChatOkOutputBody;
use crate::app::UseCases;

// The path of `setConversationViewing`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct SetConversationViewingPath {
    #[serde(rename = "conversationId")]
    #[param(format = Uuid)]
    conversation_id: String,
}

// The body of `setConversationViewing`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SetConversationViewingInputBody {
    /// true every 30 s while the conversation is open, false on leaving
    viewing: bool,
}

#[utoipa::path(
    put,
    path = "/conversations/{conversationId}/viewing",
    operation_id = "setConversationViewing",
    tag = "chats",
    summary = "NTF-2: the conversation is open on a device (refresh every 30 s); notifications skip its pushes",
    security(("memberBearer" = [])),
    params(SetConversationViewingPath),
    request_body = SetConversationViewingInputBody,
    responses((status = 200, description = "OK", body = ChatOkOutputBody))
)]
pub(super) async fn set_conversation_viewing(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Path(path): Path<SetConversationViewingPath>,
    Json(body): Json<SetConversationViewingInputBody>,
) -> HttpResult<Json<ChatOkOutputBody>> {
    check_uuid("path.conversationId", &path.conversation_id)?;
    cases
        .set_conversation_viewing(&member.user_id, &path.conversation_id, body.viewing)
        .await?;
    Ok(Json(ChatOkOutputBody { ok: true }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: PUT /v1/conversations/{conversationId}/viewing answers its contract and the problem codes"]
    fn set_conversation_viewing_http() {}
}
