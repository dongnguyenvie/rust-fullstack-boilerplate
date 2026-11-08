//! `markConversationRead`: `POST /v1/conversations/{conversationId}/read`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::realtime::ChatReadReceipt;
use super::schemas::check_uuid;
use crate::app::UseCases;

// The path of `markConversationRead`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct MarkConversationReadPath {
    #[serde(rename = "conversationId")]
    #[param(format = Uuid)]
    conversation_id: String,
}

// The body of `markConversationRead`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MarkConversationReadInputBody {
    /// The newest message the member has seen
    #[schema(format = Uuid)]
    message_id: String,
}

// The response of `markConversationRead`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct MarkConversationReadOutputBody {
    receipt: ChatReadReceipt,
}

#[utoipa::path(
    post,
    path = "/conversations/{conversationId}/read",
    operation_id = "markConversationRead",
    tag = "chats",
    summary = "CHA-17: moves the read position forward only",
    security(("memberBearer" = [])),
    params(MarkConversationReadPath),
    request_body = MarkConversationReadInputBody,
    responses((status = 200, description = "OK", body = MarkConversationReadOutputBody))
)]
pub(super) async fn mark_conversation_read(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Path(path): Path<MarkConversationReadPath>,
    Json(body): Json<MarkConversationReadInputBody>,
) -> HttpResult<Json<MarkConversationReadOutputBody>> {
    check_uuid("path.conversationId", &path.conversation_id)?;
    check_uuid("body.messageId", &body.message_id)?;
    let receipt = cases
        .mark_conversation_read(&member.user_id, &path.conversation_id, &body.message_id)
        .await?;
    Ok(Json(MarkConversationReadOutputBody {
        receipt: receipt.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/conversations/{conversationId}/read answers its contract and the problem codes"]
    fn mark_conversation_read_http() {}
}
