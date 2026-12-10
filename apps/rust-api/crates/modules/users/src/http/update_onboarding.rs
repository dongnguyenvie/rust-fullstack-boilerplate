//! `updateOnboarding`: `PATCH /v1/me`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{ConsentedMember, MeOutputBody};
use crate::app::UseCases;

// The body of `updateOnboarding`. The wire bound is 100; the first-name rules (ACC-80) are the
// domain's.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UpdateOnboardingInput {
    #[schema(max_length = 100, nullable = false)]
    #[validate(length(max = 100))]
    pub(super) first_name: Option<String>,
}

#[utoipa::path(
    patch,
    path = "/me",
    operation_id = "updateOnboarding",
    tag = "users",
    summary = "Save the first name",
    security(("memberBearer" = [])),
    request_body = UpdateOnboardingInput,
    responses((status = 200, description = "OK", body = MeOutputBody), ValidationFailed)
)]
pub(super) async fn update_onboarding(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    Valid(Json(body)): Valid<Json<UpdateOnboardingInput>>,
) -> HttpResult<Json<MeOutputBody>> {
    let me = cases
        .update_onboarding(&member.user_id, body.first_name.as_deref())
        .await?;
    Ok(Json(me.into()))
}
