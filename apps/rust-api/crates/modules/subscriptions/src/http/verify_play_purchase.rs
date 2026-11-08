//! `verifyPlayPurchase`: `POST /v1/subscriptions/play/purchases`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{SubscriptionBody, check_len, validated};
use crate::app::UseCases;

// The body of `verifyPlayPurchase`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VerifyPlayPurchaseInput {
    #[schema(min_length = 1, max_length = 200)]
    product_id: String,
    #[schema(min_length = 1, max_length = 4000)]
    purchase_token: String,
}

#[utoipa::path(
    post,
    path = "/subscriptions/play/purchases",
    operation_id = "verifyPlayPurchase",
    tag = "subscriptions",
    summary = "Verify, bind and acknowledge a Google Play subscription (SUB-7); the app finishes the purchase after this",
    security(("memberBearer" = [])),
    request_body = VerifyPlayPurchaseInput,
    responses((status = 200, description = "OK", body = SubscriptionBody))
)]
pub(super) async fn verify_play_purchase(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Json(body): Json<VerifyPlayPurchaseInput>,
) -> HttpResult<Json<SubscriptionBody>> {
    let mut errs = Vec::new();
    check_len(&mut errs, "body.productId", &body.product_id, 200);
    check_len(&mut errs, "body.purchaseToken", &body.purchase_token, 4000);
    validated(errs)?;
    let s = cases
        .verify_play_purchase(&member.user_id, &body.product_id, &body.purchase_token)
        .await?;
    Ok(Json(SubscriptionBody::of(s)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/subscriptions/play/purchases binds, acknowledges and grants the plan; INVALID_PURCHASE, UNKNOWN_PRODUCT, PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT, STORE_UNAVAILABLE; 422 on length"]
    fn verify_play_purchase_http() {}
}
