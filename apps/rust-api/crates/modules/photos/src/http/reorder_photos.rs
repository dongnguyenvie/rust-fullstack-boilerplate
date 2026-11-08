//! `reorderPhotos`: `PUT /v1/photos/order`.

use std::collections::HashSet;
use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{PhotosOutput, invalid};
use crate::app::{ReorderPhotosInput as ReorderCase, UseCases};
use crate::domain::PHOTOS_MAX;

fn ids_schema() -> utoipa::openapi::Array {
    use utoipa::openapi::schema::SchemaType;
    use utoipa::openapi::{ArrayBuilder, ObjectBuilder, Type};
    ArrayBuilder::new()
        .schema_type(SchemaType::from_iter([Type::Array, Type::Null]))
        .items(ObjectBuilder::new().schema_type(Type::String))
        .max_items(Some(9))
        .unique_items(true)
        .build()
}

// The body of `reorderPhotos`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct ReorderPhotosInput {
    #[schema(schema_with = ids_schema, required = true)]
    ids: Option<Vec<String>>,
}

#[utoipa::path(
    put,
    path = "/photos/order",
    operation_id = "reorderPhotos",
    tag = "photos",
    summary = "Takes the complete ordered list of the member's photo ids (PHO-8)",
    security(("memberBearer" = [])),
    request_body = ReorderPhotosInput,
    responses((status = 200, description = "OK", body = PhotosOutput))
)]
pub(super) async fn reorder_photos(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Json(body): Json<ReorderPhotosInput>,
) -> HttpResult<Json<PhotosOutput>> {
    let ids = body.ids.unwrap_or_default();
    if ids.len() as i64 > PHOTOS_MAX {
        return Err(invalid("body.ids", "expected array length <= 9").into());
    }
    let mut seen = HashSet::new();
    for (i, id) in ids.iter().enumerate() {
        if !seen.insert(id.as_str()) {
            return Err(invalid(
                &format!("body.ids[{i}]"),
                "expected array items to be unique",
            )
            .into());
        }
    }
    let rows = cases
        .reorder_photos(&member.user_id, ReorderCase { ids })
        .await?;
    Ok(Json(PhotosOutput::of(rows)))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: PUT /v1/photos/order answers its contract and the problem codes"]
    fn reorder_photos_http() {}
}
