//! `registerPushToken`: `POST /v1/push-tokens` (NTF-9).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Valid, ValidationFailed};
use rb_mod_auth_port::schemas::DevicePlatformInput;
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::OkAckOutputBody;
use crate::app::{RegisterPushTokenInput, UseCases};
use crate::domain::constants::{DEVICE_ID_MAX, TOKEN_MAX};

// `validator` takes a literal: the contract and the domain limits stay the same.
const _: () = assert!(TOKEN_MAX == 300 && DEVICE_ID_MAX == 200);

#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RegisterPushTokenInputBody {
    /// Expo push token
    #[schema(min_length = 1, max_length = 300)]
    #[validate(length(min = 1, max = 300))]
    token: String,
    #[schema(min_length = 1, max_length = 200)]
    #[validate(length(min = 1, max = 200))]
    device_id: String,
    #[schema(inline)]
    platform: DevicePlatformInput,
}

#[utoipa::path(
    post,
    path = "/push-tokens",
    operation_id = "registerPushToken",
    tag = "notifications",
    summary = "Register this device's push token",
    request_body = RegisterPushTokenInputBody,
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = OkAckOutputBody), ValidationFailed)
)]
pub(super) async fn register_push_token(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    Valid(Json(body)): Valid<Json<RegisterPushTokenInputBody>>,
) -> HttpResult<Json<OkAckOutputBody>> {
    cases
        .register_push_token(
            &m.user_id,
            RegisterPushTokenInput {
                token: body.token,
                device_id: body.device_id,
                platform: body.platform.as_str(),
            },
        )
        .await?;
    Ok(Json(OkAckOutputBody::new(true)))
}
