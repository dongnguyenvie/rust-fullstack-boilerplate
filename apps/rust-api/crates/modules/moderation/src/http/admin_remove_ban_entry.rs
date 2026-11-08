//! `adminRemoveBanEntry`: `POST /v1/admin/moderation/ban-entries/{id}/remove` (MOD-22).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use super::schemas::{ModerationOkOutputBody, invalid, meta};
use crate::app::UseCases;

// The path of `adminRemoveBanEntry`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminRemoveBanEntryPath {
    #[param(format = Uuid)]
    id: String,
}

// The body of `adminRemoveBanEntry`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = RemoveBanEntryInputBody)]
#[serde(deny_unknown_fields)]
pub struct AdminRemoveBanEntryInputBody {
    /// At least 10 characters
    #[schema(max_length = 2000)]
    note: String,
}

#[utoipa::path(
    post,
    path = "/admin/moderation/ban-entries/{id}/remove",
    operation_id = "adminRemoveBanEntry",
    tag = "admin-moderation",
    summary = "Removes an entry by hand with a note (MOD-22)",
    params(AdminRemoveBanEntryPath),
    request_body = AdminRemoveBanEntryInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ModerationOkOutputBody))
)]
pub(super) async fn admin_remove_ban_entry(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminRemoveBanEntryPath>,
    Json(body): Json<AdminRemoveBanEntryInputBody>,
) -> HttpResult<Json<ModerationOkOutputBody>> {
    cases.require(&admin, PermissionKey::BanListWrite)?;
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    if body.note.chars().count() > 2000 {
        return Err(invalid("body.note", "expected length <= 2000").into());
    }
    cases
        .admin_remove_ban_entry(&admin.admin_id, &path.id, &body.note, &meta(&ctx))
        .await?;
    Ok(Json(ModerationOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/ban-entries/{id}/remove answers {ok:true}, NOTE_REQUIRED, 404"]
    fn admin_remove_ban_entry_http() {}
}
