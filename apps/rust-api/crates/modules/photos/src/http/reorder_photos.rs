//! `reorderPhotos`: `PUT /v1/photos/order`.

use std::collections::HashSet;
use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::ValidationRule;
use rb_kernel_core::validate::Violations;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Valid, ValidationFailed};
use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::PhotosOutput;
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
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct ReorderPhotosInput {
    #[schema(schema_with = ids_schema, required = true)]
    #[validate(length(max = 9, message = "expected array length <= 9"))]
    ids: Option<Vec<String>>,
}

#[cfg(test)]
impl ReorderPhotosInput {
    pub(super) fn ids(&self) -> &[String] {
        self.ids.as_deref().unwrap_or_default()
    }
}

// The rule and the schema above spell the domain's bound (`validator` takes a literal).
const _: () = assert!(PHOTOS_MAX == 9);

/// `UNIQUE` at every id that repeats an earlier one, located by its index.
pub(super) fn unique_ids(ids: &[String]) -> Result<(), AppError> {
    let mut seen = HashSet::new();
    let mut v = Violations::new();
    for (i, id) in ids.iter().enumerate() {
        v.check(
            seen.insert(id.as_str()),
            format!("body.ids[{i}]"),
            ValidationRule::Unique,
            "expected array items to be unique",
        );
    }
    v.into_result()
}

#[utoipa::path(
    put,
    path = "/photos/order",
    operation_id = "reorderPhotos",
    tag = "photos",
    summary = "Takes the complete ordered list of the member's photo ids (PHO-8)",
    security(("memberBearer" = [])),
    request_body = ReorderPhotosInput,
    responses((status = 200, description = "OK", body = PhotosOutput), ValidationFailed)
)]
pub(super) async fn reorder_photos(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Valid(Json(body)): Valid<Json<ReorderPhotosInput>>,
) -> HttpResult<Json<PhotosOutput>> {
    let ids = body.ids.unwrap_or_default();
    unique_ids(&ids)?;
    let rows = cases
        .reorder_photos(&member.user_id, ReorderCase { ids })
        .await?;
    Ok(Json(PhotosOutput::of(rows)))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use crate::app::testing::{Harness, new_id};
    use crate::http::testcall::on;

    #[tokio::test]
    async fn reorder_photos_http() {
        let Some(h) = Harness::with_db() else { return };
        let me = h.visible_member();
        let (a, b) = (h.photo(&me, 0), h.photo(&me, 1));
        let put = |u: Option<String>, body| {
            let h = &h;
            async move { on(h, "PUT", "/v1/photos/order", u.as_deref(), Some(body)).await }
        };
        let (s, _) = put(None, json!({"ids": [a.id, b.id]})).await;
        assert_eq!(s, 401);
        let (s, r) = put(Some(me.clone()), json!({"ids": [a.id, a.id]})).await;
        assert_eq!(s, 422, "{r}");
        let ten: Vec<String> = (0..10).map(|_| new_id()).collect();
        let (s, r) = put(Some(me.clone()), json!({"ids": ten})).await;
        assert_eq!(s, 422, "{r}");
        let (s, r) = put(Some(me.clone()), json!({"ids": [a.id]})).await;
        assert_eq!((s, r["code"].as_str()), (400, Some("INVALID_ORDER")));
        let (s, r) = put(Some(me.clone()), json!({"ids": [b.id, a.id]})).await;
        assert_eq!(s, 200, "{r}");
        assert_eq!(r["data"][0]["id"], b.id);
        assert_eq!(r["data"][0]["position"], 0);
        assert_eq!(r["data"][1]["id"], a.id);
    }
}
