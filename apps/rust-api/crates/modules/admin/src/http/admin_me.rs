//! `adminMe`: `GET /v1/admin/me`, also while the password must change (Go `h.me`).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json};
use serde::Serialize;
use utoipa::ToSchema;

use super::schemas::{MeBody, SignedIn};
use crate::app::UseCases;

// The signed-in staff account.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct MeOutput {
    admin: MeBody,
}

#[utoipa::path(
    get,
    path = "/admin/me",
    operation_id = "adminMe",
    tag = "admin-auth",
    summary = "Role and permissions for the UI; the server checks every call regardless",
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = MeOutput))
)]
pub(super) async fn admin_me(
    State(cases): State<Arc<UseCases>>,
    SignedIn(me): SignedIn,
) -> HttpResult<Json<MeOutput>> {
    let admin = cases.admin_me(&me.admin_id).await?;
    Ok(Json(MeOutput {
        admin: admin.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: http: GET /v1/admin/me returns role and permissions, also with mustChangePassword; 401 without a token"]
    fn admin_me_http() {}
}
