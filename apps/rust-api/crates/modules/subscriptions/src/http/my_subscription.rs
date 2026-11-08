//! `mySubscription`: `GET /v1/subscriptions/me`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};

use super::schemas::SubscriptionBody;
use crate::app::UseCases;

#[utoipa::path(
    get,
    path = "/subscriptions/me",
    operation_id = "mySubscription",
    tag = "subscriptions",
    summary = "The member's plan, status, renewal and the store's management link (SUB-4, SUB-16)",
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = SubscriptionBody))
)]
pub(super) async fn my_subscription(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
) -> HttpResult<Json<SubscriptionBody>> {
    let s = cases.my_subscription(&member.user_id).await?;
    Ok(Json(SubscriptionBody::of(s)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/subscriptions/me answers FREE with nulls, then the store plan after a purchase; 401 without a member"]
    fn my_subscription_http() {}
}
