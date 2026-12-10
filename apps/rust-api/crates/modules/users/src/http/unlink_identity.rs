//! `unlinkIdentity`: `DELETE /v1/me/identities/{id}`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, OkOutputBody, Path, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::IntoParams;
use validator::Validate;

use super::schemas::ConsentedMember;
use crate::app::UseCases;

#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct UnlinkIdentityPath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

#[utoipa::path(
    delete,
    path = "/me/identities/{id}",
    operation_id = "unlinkIdentity",
    tag = "users",
    summary = "Unlink a sign-in method",
    params(UnlinkIdentityPath),
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = OkOutputBody), ValidationFailed)
)]
pub(super) async fn unlink_identity(
    State(cases): State<Arc<UseCases>>,
    member: ConsentedMember,
    Valid(Path(path)): Valid<Path<UnlinkIdentityPath>>,
) -> HttpResult<Json<OkOutputBody>> {
    cases.unlink_identity(&member.user_id, &path.id).await?;
    Ok(Json(OkOutputBody::new(true)))
}
