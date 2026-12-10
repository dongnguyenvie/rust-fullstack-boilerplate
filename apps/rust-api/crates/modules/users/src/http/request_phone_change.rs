//! `requestPhoneChange`: `POST /v1/me/phone-change`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, RequestContext, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentedMember, ContactChangeOutputBody, OtpLocaleInput, empty_or_two};
use crate::app::UseCases;

// The new number; `country` is used when it has no `+` (an empty one is none).
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RequestPhoneChangeInput {
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    new_phone: String,
    #[schema(min_length = 2, max_length = 2, nullable = false)]
    #[validate(custom(function = "empty_or_two"))]
    country: Option<String>,
    #[schema(inline, nullable = false)]
    locale: Option<OtpLocaleInput>,
}

#[utoipa::path(
    post,
    path = "/me/phone-change",
    operation_id = "requestPhoneChange",
    tag = "users",
    summary = "Send a code to a new phone number",
    security(("memberBearer" = [])),
    request_body = RequestPhoneChangeInput,
    responses((status = 200, description = "OK", body = ContactChangeOutputBody), ValidationFailed)
)]
pub(super) async fn request_phone_change(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    ctx: RequestContext,
    Valid(Json(body)): Valid<Json<RequestPhoneChangeInput>>,
) -> HttpResult<Json<ContactChangeOutputBody>> {
    let country = body.country.unwrap_or_default();
    let r = cases
        .request_phone_change(
            &member.user_id,
            &body.new_phone,
            &country,
            body.locale.map(Into::into),
            &ctx.client.ip,
        )
        .await?;
    Ok(Json(r.into()))
}
