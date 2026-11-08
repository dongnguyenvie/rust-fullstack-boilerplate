//! `memberPhotos`: `GET /v1/members/{memberId}/photos`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Path};
use serde::Deserialize;
use utoipa::IntoParams;

use super::schemas::{PhotosOutput, check_uuid};
use crate::app::UseCases;

// The path of `memberPhotos`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct MemberPhotosPath {
    #[serde(rename = "memberId")]
    #[param(format = Uuid)]
    member_id: String,
}

#[utoipa::path(
    get,
    path = "/members/{memberId}/photos",
    operation_id = "memberPhotos",
    tag = "photos",
    summary = "Another member's gallery in order; NOT_FOUND when hidden or blocked (PHO-9)",
    security(("memberBearer" = [])),
    params(MemberPhotosPath),
    responses((status = 200, description = "OK", body = PhotosOutput))
)]
pub(super) async fn member_photos(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Path(path): Path<MemberPhotosPath>,
) -> HttpResult<Json<PhotosOutput>> {
    check_uuid("path.memberId", &path.member_id)?;
    let rows = cases
        .member_photos(&member.user_id, &path.member_id)
        .await?;
    Ok(Json(PhotosOutput::of(rows)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/members/{memberId}/photos answers its contract and the problem codes"]
    fn member_photos_http() {}
}
