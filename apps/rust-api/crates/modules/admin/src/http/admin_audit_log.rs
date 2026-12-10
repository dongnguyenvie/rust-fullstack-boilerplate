//! `adminAuditLog`: `GET /v1/admin/audit-log`.

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::{PermissionKey, ValidationRule};
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, PageInfoBody, Query, RequestContext, ValidationFailed, validate_in,
};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;
use utoipa::{IntoParams, ToSchema};
use validator::{Validate, ValidationError};

use super::schemas::caller;
use crate::app::{AuditFilter, AuditRow, UseCases};

// The query of `adminAuditLog`; an empty string is no filter.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct AdminAuditLogQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    #[validate(range(min = 1, max = 100))]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
    #[serde(default, rename = "actorId", deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    actor_id: Option<String>,
    #[serde(default, rename = "targetUserId", deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    target_user_id: Option<String>,
    #[serde(default, deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, max_length = 100)]
    #[validate(length(max = 100))]
    action: Option<String>,
    /// RFC 3339, inclusive
    #[serde(default, deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = DateTime)]
    #[validate(custom(function = "rfc3339"))]
    from: Option<String>,
    /// RFC 3339, exclusive
    #[serde(default, deserialize_with = "non_empty")]
    #[param(value_type = Option<String>, format = DateTime)]
    #[validate(custom(function = "rfc3339"))]
    to: Option<String>,
}

fn default_first() -> i64 {
    20
}

// One audit row.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[schema(as = AuditEntry)]
pub struct AuditEntryBody {
    id: String,
    #[schema(required = true)]
    actor_id: Option<String>,
    #[schema(required = true)]
    actor_email: Option<String>,
    /// A value such as user.ban or permission_denied
    action: String,
    entity_type: String,
    #[schema(required = true)]
    entity_id: Option<String>,
    #[schema(required = true)]
    target_user_id: Option<String>,
    #[schema(required = true, value_type = Value)]
    before: Option<Value>,
    #[schema(required = true, value_type = Value)]
    after: Option<Value>,
    #[schema(required = true)]
    request_id: Option<String>,
    created_at: DateTime<Utc>,
}

impl From<AuditRow> for AuditEntryBody {
    fn from(r: AuditRow) -> Self {
        Self {
            id: r.id,
            actor_id: r.actor_id,
            actor_email: r.actor_email,
            action: r.action,
            entity_type: r.entity_type,
            entity_id: r.entity_id,
            target_user_id: r.target_user_id,
            before: r.before,
            after: r.after,
            request_id: r.request_id,
            created_at: r.created_at,
        }
    }
}

// The response of `adminAuditLog`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[schema(as = PageAuditEntry)]
pub struct PageAuditEntryBody {
    #[schema(nullable = true)]
    data: Vec<AuditEntryBody>,
    page_info: PageInfoBody,
}

/// An empty string is no filter.
fn non_empty<'de, D: Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    Ok(Option::<String>::deserialize(d)?.filter(|s| !s.is_empty()))
}

fn instant(s: &str) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(s)
        .ok()
        .map(|t| t.with_timezone(&Utc))
}

fn rfc3339(s: &str) -> Result<(), ValidationError> {
    match instant(s) {
        Some(_) => Ok(()),
        None => Err(ValidationError::new(ValidationRule::Type.as_str())
            .with_message("expected string to be RFC 3339 date-time".into())),
    }
}

#[utoipa::path(
    get,
    path = "/admin/audit-log",
    operation_id = "adminAuditLog",
    tag = "admin-audit",
    summary = "Audit log, newest first",
    security(("adminBearer" = [])),
    params(AdminAuditLogQuery),
    responses((status = 200, description = "OK", body = PageAuditEntryBody), ValidationFailed)
)]
pub(super) async fn admin_audit_log(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    AdminAuth(admin): AdminAuth,
    Query(q): Query<AdminAuditLogQuery>,
) -> HttpResult<Json<PageAuditEntryBody>> {
    cases
        .require(
            &admin,
            &caller(&ctx),
            "adminAuditLog",
            PermissionKey::AuditRead,
        )
        .await?;
    // A staff member without the permission is refused before the input is judged.
    validate_in("query", &q)?;
    let filter = AuditFilter {
        actor_id: q.actor_id,
        target_user_id: q.target_user_id,
        action: q.action,
        from: q.from.as_deref().and_then(instant),
        to: q.to.as_deref().and_then(instant),
    };
    let page = cases
        .admin_audit_log(
            filter,
            &PageInput {
                first: q.first,
                after: q.after,
            },
        )
        .await?;
    Ok(Json(PageAuditEntryBody {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}
