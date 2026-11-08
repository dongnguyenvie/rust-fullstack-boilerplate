//! `adminAddBanEntry`: `POST /v1/admin/moderation/ban-entries` (MOD-23).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{AdminAuth, HttpResult, Json, RequestContext};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{BanEntryOutputBody, BanKindChoice, invalid, meta};
use crate::app::{AddBanEntryInput, UseCases};

// The body of `adminAddBanEntry`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = AddBanEntryInputBody)]
#[serde(deny_unknown_fields)]
pub struct AdminAddBanEntryInputBody {
    #[schema(inline)]
    kind: BanKindChoice,
    /// Hashed on the way in, never stored
    #[schema(min_length = 1, max_length = 320)]
    value: String,
    #[schema(max_length = 64)]
    reason: String,
    /// At least 10 characters
    #[schema(max_length = 2000)]
    note: String,
}

#[utoipa::path(
    post,
    path = "/admin/moderation/ban-entries",
    operation_id = "adminAddBanEntry",
    tag = "admin-moderation",
    summary = "Lists a value by hand (MOD-23)",
    request_body = AdminAddBanEntryInputBody,
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = BanEntryOutputBody))
)]
pub(super) async fn admin_add_ban_entry(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Json(body): Json<AdminAddBanEntryInputBody>,
) -> HttpResult<Json<BanEntryOutputBody>> {
    cases.require(&admin, PermissionKey::BanListWrite)?;
    let n = body.value.chars().count();
    if !(1..=320).contains(&n) {
        return Err(invalid("body.value", "expected length between 1 and 320").into());
    }
    if body.reason.chars().count() > 64 {
        return Err(invalid("body.reason", "expected length <= 64").into());
    }
    if body.note.chars().count() > 2000 {
        return Err(invalid("body.note", "expected length <= 2000").into());
    }
    let entry = cases
        .admin_add_ban_entry(
            &admin.admin_id,
            AddBanEntryInput {
                kind: body.kind.as_str().to_owned(),
                value: body.value,
                reason: body.reason,
                note: body.note,
            },
            &meta(&ctx),
        )
        .await?;
    Ok(Json(BanEntryOutputBody {
        entry: entry.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/admin/moderation/ban-entries answers its contract and the problem codes"]
    fn admin_add_ban_entry_http() {}
}
