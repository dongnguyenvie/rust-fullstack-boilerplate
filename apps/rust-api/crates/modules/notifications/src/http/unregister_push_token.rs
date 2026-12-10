//! `unregisterPushToken`: `DELETE /v1/push-tokens?token=`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Query, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::IntoParams;
use validator::Validate;

use super::schemas::OkAckOutputBody;
use crate::app::UseCases;
use crate::domain::constants::TOKEN_MAX;

// `validator` takes a literal: the contract and the domain limit stay the same.
const _: () = assert!(TOKEN_MAX == 300);

#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct UnregisterPushTokenQuery {
    #[param(min_length = 1, max_length = 300, explode = false)]
    #[validate(length(max = 300))]
    token: Option<String>,
}

#[utoipa::path(
    delete,
    path = "/push-tokens",
    operation_id = "unregisterPushToken",
    tag = "notifications",
    summary = "Remove a push token",
    params(UnregisterPushTokenQuery),
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = OkAckOutputBody), ValidationFailed)
)]
pub(super) async fn unregister_push_token(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    Valid(Query(q)): Valid<Query<UnregisterPushTokenQuery>>,
) -> HttpResult<Json<OkAckOutputBody>> {
    // An empty `token=` is no token (empty query values are skipped).
    let token = q.token.unwrap_or_default();
    cases.unregister_push_token(&m.user_id, &token).await?;
    Ok(Json(OkAckOutputBody::new(true)))
}
