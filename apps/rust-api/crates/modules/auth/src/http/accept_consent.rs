//! `acceptConsent`: `POST /v1/auth/consent`; no consent needed (it grants it).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, RequestContext, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{OkOutputBody, client_meta};
use crate::app::{LegalVersions, UseCases};

// The Terms and Privacy versions the member accepts.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AcceptConsentInput {
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    terms_version: String,
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    privacy_version: String,
}

#[utoipa::path(
    post,
    path = "/auth/consent",
    operation_id = "acceptConsent",
    tag = "auth",
    summary = "Accept the current Terms and Privacy",
    request_body = AcceptConsentInput,
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = OkOutputBody), ValidationFailed)
)]
pub(super) async fn accept_consent(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    ctx: RequestContext,
    Valid(Json(body)): Valid<Json<AcceptConsentInput>>,
) -> HttpResult<Json<OkOutputBody>> {
    let versions = LegalVersions {
        terms: body.terms_version,
        privacy: body.privacy_version,
    };
    cases
        .accept_consent(&m.user_id, &versions, &client_meta(&ctx))
        .await?;
    Ok(Json(OkOutputBody::new(true)))
}
