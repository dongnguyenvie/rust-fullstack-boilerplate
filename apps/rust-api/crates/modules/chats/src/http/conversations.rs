//! `conversations`: `GET /v1/conversations`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::{ChatConversation, ChatPageInfo, check_first, page_info_ref};
use crate::app::UseCases;
use crate::domain::CONVERSATIONS_PAGE_SIZE;

// The query of `conversations`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct ConversationsQuery {
    /// Page size
    #[serde(default)]
    #[param(minimum = 1, maximum = 100)]
    first: Option<i64>,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
}

// The response of `conversations`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = PageChatConversation)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageChatConversation {
    #[schema(nullable = true)]
    data: Vec<ChatConversation>,
    #[schema(schema_with = page_info_ref)]
    page_info: ChatPageInfo,
}

#[utoipa::path(
    get,
    path = "/conversations",
    operation_id = "conversations",
    tag = "chats",
    summary = "CHA-21..23: open conversations with a message, latest first",
    security(("memberBearer" = [])),
    params(ConversationsQuery),
    responses((status = 200, description = "OK", body = PageChatConversation))
)]
pub(super) async fn conversations(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Query(q): Query<ConversationsQuery>,
) -> HttpResult<Json<PageChatConversation>> {
    let first = check_first(q.first, CONVERSATIONS_PAGE_SIZE)?;
    let page = cases
        .conversations(
            &member.user_id,
            PageInput {
                first,
                after: q.after,
            },
        )
        .await?;
    Ok(Json(PageChatConversation {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/conversations answers its contract and the problem codes"]
    fn conversations_http() {}
}
