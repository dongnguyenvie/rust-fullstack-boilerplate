//! `subscriptionProducts`: `GET /v1/subscriptions/products`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Serialize;
use utoipa::ToSchema;

use crate::app::UseCases;

/// One product of the paywall.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SubscriptionProduct {
    product_id: String,
    plan: String,
    period_months: i64,
}

/// The paywall catalog.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct SubscriptionProductsBody {
    #[schema(nullable = true)]
    products: Vec<SubscriptionProduct>,
}

#[utoipa::path(
    get,
    path = "/subscriptions/products",
    operation_id = "subscriptionProducts",
    tag = "subscriptions",
    summary = "The paywall catalog; localised prices come from the store by productId (SUB-5)",
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = SubscriptionProductsBody))
)]
pub(super) async fn subscription_products(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(_member): MemberAuth,
) -> HttpResult<Json<SubscriptionProductsBody>> {
    let products = cases
        .subscription_products()
        .into_iter()
        .map(|p| SubscriptionProduct {
            product_id: p.product_id,
            plan: p.plan,
            period_months: p.period_months,
        })
        .collect();
    Ok(Json(SubscriptionProductsBody { products }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/subscriptions/products lists bp_premium_1m, 6m and 12m with plan PREMIUM and their months"]
    fn subscription_products_http() {}
}
