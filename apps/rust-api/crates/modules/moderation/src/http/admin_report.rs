//! `adminReport`: `GET /v1/admin/moderation/reports/{id}` (MOD-14, MOD-27).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminAuth, HttpResult, Json, Path, RequestContext};
use serde::Deserialize;
use utoipa::IntoParams;

use super::queue_schemas::ReportOutputBody;
use super::schemas::{invalid, meta};
use crate::app::UseCases;

// The path of `adminReport`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct AdminReportPath {
    #[param(format = Uuid)]
    id: String,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/reports/{id}",
    operation_id = "adminReport",
    tag = "admin-moderation",
    summary = "A report with its evidence; logs evidence.view (MOD-14, MOD-27)",
    params(AdminReportPath),
    security(("adminBearer" = [])),
    responses((status = 200, description = "OK", body = ReportOutputBody))
)]
pub(super) async fn admin_report(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Path(path): Path<AdminReportPath>,
) -> HttpResult<Json<ReportOutputBody>> {
    cases.require(&admin, PermissionKey::ReportRead)?;
    if !ids::valid(&path.id) {
        return Err(invalid("path.id", "expected string to be RFC 9562 UUID").into());
    }
    let can_evidence = cases.require(&admin, PermissionKey::EvidenceRead).is_ok();
    let detail = cases
        .admin_report(&admin.admin_id, &path.id, can_evidence, &meta(&ctx))
        .await?;
    Ok(Json(ReportOutputBody {
        report: detail.into(),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/admin/moderation/reports/{id} answers its contract and the problem codes"]
    fn admin_report_http() {}
}
