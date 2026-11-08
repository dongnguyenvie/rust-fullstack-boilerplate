//! `createConversation`: `POST /v1/conversations`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use super::schemas::{ChatConversation, check_uuid};
use crate::app::UseCases;

// The body of `createConversation`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateConversationInputBody {
    /// The member to talk to
    #[schema(format = Uuid)]
    member_id: String,
}

// The response of `createConversation`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = CreateConversationOutput)]
#[serde(deny_unknown_fields)]
pub struct CreateConversationOutput {
    conversation: ChatConversation,
}

#[utoipa::path(
    post,
    path = "/conversations",
    operation_id = "createConversation",
    tag = "chats",
    summary = "CHA-123..126: opens or returns the 1-1 conversation with a member; INVALID_TARGET for oneself, NOT_FOUND for an unknown or inactive member, CHAT_NOT_ALLOWED when the conversation gate refuses, RATE_LIMITED",
    security(("memberBearer" = [])),
    request_body = CreateConversationInputBody,
    responses((status = 200, description = "OK", body = CreateConversationOutput))
)]
pub(super) async fn create_conversation(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Json(body): Json<CreateConversationInputBody>,
) -> HttpResult<Json<CreateConversationOutput>> {
    check_uuid("body.memberId", &body.member_id)?;
    let c = cases
        .create_conversation(&member.user_id, &body.member_id)
        .await?;
    Ok(Json(CreateConversationOutput {
        conversation: c.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/conversations answers its contract and the problem codes"]
    fn create_conversation_http() {}
}
