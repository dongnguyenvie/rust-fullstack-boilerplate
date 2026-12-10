//! `adminRemoveBanEntry`: `POST /v1/admin/moderation/ban-entries/{id}/remove` (MOD-22).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, Path, RequestContext, ValidationFailed, validate_in,
};
use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::schemas::{ModerationOkOutputBody, meta};
use crate::app::UseCases;

// The path of `adminRemoveBanEntry`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Path)]
pub struct AdminRemoveBanEntryPath {
    #[param(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    id: String,
}

// The body of `adminRemoveBanEntry`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[schema(as = RemoveBanEntryInputBody)]
#[serde(deny_unknown_fields)]
pub struct AdminRemoveBanEntryInputBody {
    /// At least 10 characters
    #[schema(max_length = 2000)]
    #[validate(length(max = 2000))]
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
    responses((status = 200, description = "OK", body = ModerationOkOutputBody), ValidationFailed)
)]
pub(super) async fn admin_remove_ban_entry(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminRemoveBanEntryPath>,
    Json(body): Json<AdminRemoveBanEntryInputBody>,
) -> HttpResult<Json<ModerationOkOutputBody>> {
    cases.require(&admin, PermissionKey::BanListWrite)?;
    validate_in("path", &path)?;
    validate_in("body", &body)?;
    cases
        .admin_remove_ban_entry(&admin.admin_id, &path.id, &body.note, &meta(&ctx))
        .await?;
    Ok(Json(ModerationOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, json};

    use crate::app::testing::{Harness, new_id};
    use crate::http::testcall::{admin, on};

    const NOTE: &str = "a long enough note";

    fn code(v: &Value) -> Option<&str> {
        v["code"].as_str()
    }

    #[tokio::test]
    async fn admin_remove_ban_entry_http() {
        let Some(h) = Harness::with_db() else { return };
        let (adm, _) = admin(&h, "admin", "admin@example.test");
        let (moderator, _) = admin(&h, "moderator", "mod@example.test");
        let (_, added) = on(&h, "POST", "/v1/admin/moderation/ban-entries", Some(&adm),
            Some(json!({ "kind": "EMAIL", "value": format!("rm.{}@example.test", new_id()), "reason": "SPAM", "note": NOTE }))).await;
        let id = added["entry"]["id"].as_str().unwrap().to_owned();
        let path = format!("/v1/admin/moderation/ban-entries/{id}/remove");
        let (st, _) = on(&h, "POST", &path, None, Some(json!({ "note": NOTE }))).await;
        assert_eq!(st, 401);
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&moderator),
            Some(json!({ "note": NOTE })),
        )
        .await;
        assert_eq!((st, code(&v)), (403, Some("PERMISSION_REQUIRED")));
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&adm),
            Some(json!({ "note": "short" })),
        )
        .await;
        assert_eq!((st, code(&v)), (400, Some("NOTE_REQUIRED")));
        let (st, v) = on(&h, "POST", &path, Some(&adm), Some(json!({ "note": NOTE }))).await;
        assert_eq!((st, v), (200, json!({ "ok": true })));
        let (st, v) = on(&h, "POST", &path, Some(&adm), Some(json!({ "note": NOTE }))).await;
        assert_eq!((st, code(&v)), (404, Some("NOT_FOUND")));
        let (st, v) = on(
            &h,
            "POST",
            "/v1/admin/moderation/ban-entries/not-a-uuid/remove",
            Some(&adm),
            Some(json!({ "note": NOTE })),
        )
        .await;
        assert_eq!((st, code(&v)), (422, Some("VALIDATION_FAILED")));
        let (st, v) = on(
            &h,
            "POST",
            &path,
            Some(&adm),
            Some(json!({ "note": "x".repeat(2001) })),
        )
        .await;
        assert_eq!((st, code(&v)), (422, Some("VALIDATION_FAILED")));
    }
}
