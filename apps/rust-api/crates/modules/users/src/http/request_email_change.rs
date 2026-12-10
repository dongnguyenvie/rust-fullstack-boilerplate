//! `requestEmailChange`: `POST /v1/me/email-change`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, RequestContext, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentedMember, ContactChangeOutputBody, OtpLocaleInput};
use crate::app::UseCases;

// The new address; `locale` is the code mail's language (default: mine). Whether it is an address
// is the use case's `INVALID_EMAIL` (400, ACC-120), not a field rule.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RequestEmailChangeInput {
    #[schema(max_length = 320)]
    #[validate(length(max = 320))]
    new_email: String,
    #[schema(inline, nullable = false)]
    locale: Option<OtpLocaleInput>,
}

#[utoipa::path(
    post,
    path = "/me/email-change",
    operation_id = "requestEmailChange",
    tag = "users",
    summary = "Send a code to a new email",
    security(("memberBearer" = [])),
    request_body = RequestEmailChangeInput,
    responses((status = 200, description = "OK", body = ContactChangeOutputBody), ValidationFailed)
)]
pub(super) async fn request_email_change(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    ctx: RequestContext,
    Valid(Json(body)): Valid<Json<RequestEmailChangeInput>>,
) -> HttpResult<Json<ContactChangeOutputBody>> {
    let r = cases
        .request_email_change(
            &member.user_id,
            &body.new_email,
            body.locale.map(Into::into),
            &ctx.client.ip,
        )
        .await?;
    Ok(Json(r.into()))
}
