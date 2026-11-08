//! `verifyAppStorePurchase`: `POST /v1/subscriptions/app-store/purchases`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{SubscriptionBody, check_len, validated};
use crate::app::UseCases;

// The body of `verifyAppStorePurchase`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VerifyAppStorePurchaseInput {
    #[schema(min_length = 1, max_length = 20000)]
    signed_transaction: String,
}

#[utoipa::path(
    post,
    path = "/subscriptions/app-store/purchases",
    operation_id = "verifyAppStorePurchase",
    tag = "subscriptions",
    summary = "Verify a signed App Store transaction and grant its plan (SUB-7); the app finishes the transaction after this",
    security(("memberBearer" = [])),
    request_body = VerifyAppStorePurchaseInput,
    responses((status = 200, description = "OK", body = SubscriptionBody))
)]
pub(super) async fn verify_app_store_purchase(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Json(body): Json<VerifyAppStorePurchaseInput>,
) -> HttpResult<Json<SubscriptionBody>> {
    let mut errs = Vec::new();
    check_len(
        &mut errs,
        "body.signedTransaction",
        &body.signed_transaction,
        20000,
    );
    validated(errs)?;
    let s = cases
        .verify_app_store_purchase(&member.user_id, &body.signed_transaction)
        .await?;
    Ok(Json(SubscriptionBody::of(s)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/subscriptions/app-store/purchases grants the plan; INVALID_PURCHASE, UNKNOWN_PRODUCT, PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT, STORE_UNAVAILABLE; 422 on length"]
    fn verify_app_store_purchase_http() {}
}
