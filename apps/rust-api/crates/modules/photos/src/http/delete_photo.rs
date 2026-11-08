//! `deletePhoto`: `DELETE /v1/photos/{id}`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::check_uuid;
use crate::app::UseCases;

// The path of `deletePhoto`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct DeletePhotoPath {
    #[param(format = Uuid)]
    id: String,
}

// The response of `deletePhoto`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct DeletePhotoOutput {
    ok: bool,
}

#[utoipa::path(
    delete,
    path = "/photos/{id}",
    operation_id = "deletePhoto",
    tag = "photos",
    summary = "Deletes one of the member's photos (PHO-7)",
    security(("memberBearer" = [])),
    params(DeletePhotoPath),
    responses((status = 200, description = "OK", body = DeletePhotoOutput))
)]
pub(super) async fn delete_photo(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Path(path): Path<DeletePhotoPath>,
) -> HttpResult<Json<DeletePhotoOutput>> {
    check_uuid("path.id", &path.id)?;
    let out = cases.delete_photo(&member.user_id, &path.id).await?;
    Ok(Json(DeletePhotoOutput { ok: out.ok }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: DELETE /v1/photos/{id} answers its contract and the problem codes"]
    fn delete_photo_http() {}
}
