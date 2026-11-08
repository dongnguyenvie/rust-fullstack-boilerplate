//! `myPhotos`: `GET /v1/photos`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};

use super::schemas::PhotosOutput;
use crate::app::UseCases;

#[utoipa::path(
    get,
    path = "/photos",
    operation_id = "myPhotos",
    tag = "photos",
    summary = "The signed-in member's photos in order (PHO-6)",
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = PhotosOutput))
)]
pub(super) async fn my_photos(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
) -> HttpResult<Json<PhotosOutput>> {
    let rows = cases.my_photos(&member.user_id).await?;
    Ok(Json(PhotosOutput::of(rows)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/photos answers its contract and the problem codes"]
    fn my_photos_http() {}
}
