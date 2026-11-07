//! `legalDocumentVersions`: `GET /v1/legal-documents`.

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_http::{HttpResult, Json};
use serde::Serialize;
use utoipa::ToSchema;

use super::schemas::LegalType;
use crate::app::UseCases;

#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[serde(rename_all = "camelCase")]
pub struct Version {
    // A plain string, as in the Go contract.
    #[serde(rename = "type")]
    #[schema(value_type = String)]
    doc_type: LegalType,
    #[schema(required = true)]
    version: Option<String>,
    #[schema(required = true)]
    published_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct LegalDocumentVersionsOutputBody {
    // Nullable in the Go contract; the handler always sends a list (`[]` when empty), as Go does.
    #[schema(required = true)]
    versions: Option<Vec<Version>>,
}

#[utoipa::path(
    get,
    path = "/legal-documents",
    operation_id = "legalDocumentVersions",
    tag = "appconfig",
    summary = "Current version of each legal document (public)",
    responses((status = 200, description = "OK", body = LegalDocumentVersionsOutputBody))
)]
pub(super) async fn legal_document_versions(
    State(cases): State<Arc<UseCases>>,
) -> HttpResult<Json<LegalDocumentVersionsOutputBody>> {
    let versions = cases
        .legal_versions()
        .await?
        .into_iter()
        .map(|v| Version {
            doc_type: v.doc_type.into(),
            version: v.version,
            published_at: v.published_at,
        })
        .collect();
    Ok(Json(LegalDocumentVersionsOutputBody {
        versions: Some(versions),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/legal-documents lists TERMS, PRIVACY, COMMUNITY_GUIDELINES with null version when unpublished"]
    fn legal_document_versions_http() {}
}
