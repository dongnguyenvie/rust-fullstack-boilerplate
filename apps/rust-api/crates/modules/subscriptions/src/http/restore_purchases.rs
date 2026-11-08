//! `restorePurchases`: `POST /v1/subscriptions/restore`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::FieldError;
use rb_kernel_core::enums::SubscriptionStore;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{SubscriptionBody, validated};
use crate::app::UseCases;

/// Caps each list of `restorePurchases`.
const RESTORE_LIST_MAX: usize = 100;

fn strings_schema(description: &str) -> utoipa::openapi::Array {
    use utoipa::openapi::schema::SchemaType;
    use utoipa::openapi::{ArrayBuilder, ObjectBuilder, Type};
    ArrayBuilder::new()
        .schema_type(SchemaType::from_iter([Type::Array, Type::Null]))
        .description(Some(description))
        .items(ObjectBuilder::new().schema_type(Type::String))
        .max_items(Some(RESTORE_LIST_MAX))
        .build()
}

fn signed_schema() -> utoipa::openapi::Array {
    strings_schema("App Store: signed transactions (JWS) the device holds")
}

fn tokens_schema() -> utoipa::openapi::Array {
    strings_schema("Google Play purchase tokens")
}

#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum StoreInput {
    #[serde(rename = "APP_STORE")]
    AppStore,
    #[serde(rename = "PLAY_STORE")]
    PlayStore,
}

// The body of `restorePurchases`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RestorePurchasesInput {
    #[schema(inline)]
    store: StoreInput,
    #[schema(schema_with = signed_schema)]
    #[serde(default)]
    signed_transactions: Option<Vec<String>>,
    #[schema(schema_with = tokens_schema)]
    #[serde(default)]
    purchase_tokens: Option<Vec<String>>,
}

#[utoipa::path(
    post,
    path = "/subscriptions/restore",
    operation_id = "restorePurchases",
    tag = "subscriptions",
    summary = "Settings > Restore purchases (SUB-10): purchases that fail or belong to someone else are skipped",
    security(("memberBearer" = [])),
    request_body = RestorePurchasesInput,
    responses((status = 200, description = "OK", body = SubscriptionBody))
)]
pub(super) async fn restore_purchases(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Json(body): Json<RestorePurchasesInput>,
) -> HttpResult<Json<SubscriptionBody>> {
    let signed = body.signed_transactions.unwrap_or_default();
    let tokens = body.purchase_tokens.unwrap_or_default();
    let mut errs = Vec::new();
    let too_long = format!("expected array length <= {RESTORE_LIST_MAX}");
    if signed.len() > RESTORE_LIST_MAX {
        errs.push(FieldError::new("body.signedTransactions", &too_long));
    }
    if tokens.len() > RESTORE_LIST_MAX {
        errs.push(FieldError::new("body.purchaseTokens", &too_long));
    }
    validated(errs)?;
    let store = match body.store {
        StoreInput::AppStore => SubscriptionStore::AppStore,
        StoreInput::PlayStore => SubscriptionStore::PlayStore,
    };
    let s = cases
        .restore_purchases(&member.user_id, store, &signed, &tokens)
        .await?;
    Ok(Json(SubscriptionBody::of(s)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/subscriptions/restore restores the store's purchases and answers the subscription; 422 over 100 items or an unknown store"]
    fn restore_purchases_http() {}
}
