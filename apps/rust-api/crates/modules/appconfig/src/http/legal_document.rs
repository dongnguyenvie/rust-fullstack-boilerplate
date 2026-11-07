//! `legalDocument`: `GET /v1/legal-documents/{type}`.

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, Path, Query};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::schemas::{LegalDocument, LegalType, LocaleQuery};
use crate::app::UseCases;

// The path of `legalDocument`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Path)]
pub struct LegalDocumentPath {
    #[param(inline)]
    r#type: LegalType,
}

// The query of `legalDocument`.
#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct LegalDocumentQuery {
    #[serde(default)]
    #[param(inline)]
    locale: LocaleQuery,
}

// `document` is null while nothing is published; the Go contract types it as the bare object.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct LegalDocumentOutputBody {
    #[schema(value_type = LegalDocument)]
    document: Option<LegalDocument>,
}

#[utoipa::path(
    get,
    path = "/legal-documents/{type}",
    operation_id = "legalDocument",
    tag = "appconfig",
    summary = "Current legal document (public; falls back to English)",
    params(LegalDocumentPath, LegalDocumentQuery),
    responses((status = 200, description = "OK", body = LegalDocumentOutputBody))
)]
pub(super) async fn legal_document(
    State(cases): State<Arc<UseCases>>,
    Path(path): Path<LegalDocumentPath>,
    Query(q): Query<LegalDocumentQuery>,
) -> HttpResult<Json<LegalDocumentOutputBody>> {
    let document = cases
        .legal_document(path.r#type.into(), q.locale.into())
        .await?;
    Ok(Json(LegalDocumentOutputBody {
        document: document.map(Into::into),
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: GET /v1/legal-documents/TERMS?locale=vi falls back to English; document is null when unpublished"]
    fn legal_document_http() {}
}
