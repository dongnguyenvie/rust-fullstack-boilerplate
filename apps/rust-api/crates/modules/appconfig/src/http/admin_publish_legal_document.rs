//! `adminPublishLegalDocument`: `POST /v1/admin/legal-documents`.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use rb_kernel_core::enums::{Locale, PermissionKey, ValidationRule};
use rb_kernel_http::{AdminAuth, HttpResult, Json, RequestContext, ValidationFailed, validate_in};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::{Validate, ValidationError};

use super::schemas::{LegalDocument, LegalType, meta};
use crate::app::{PublishInput, UseCases};

// The body of `adminPublishLegalDocument`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct AdminPublishLegalDocumentInputBody {
    #[serde(rename = "type")]
    #[schema(inline)]
    doc_type: LegalType,
    #[schema(inline)]
    locale: PublishLocale,
    #[schema(pattern = r"^[A-Za-z0-9._-]{1,32}$", examples("2026-11-01"))]
    #[validate(custom(function = "legal_version"))]
    version: String,
    #[schema(min_length = 1, max_length = 200000)]
    #[validate(length(min = 1, max = 200000))]
    content: String,
}

fn legal_version(v: &str) -> Result<(), ValidationError> {
    if crate::domain::is_legal_version(v) {
        Ok(())
    } else {
        Err(ValidationError::new(ValidationRule::Pattern.as_str()))
    }
}

// `Locale` in the publish body (no default: the locale is required).
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
enum PublishLocale {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

impl From<PublishLocale> for Locale {
    fn from(l: PublishLocale) -> Self {
        match l {
            PublishLocale::En => Self::En,
            PublishLocale::Vi => Self::Vi,
        }
    }
}

// The output of `adminPublishLegalDocument`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct AdminPublishLegalDocumentOutputBody {
    document: LegalDocument,
}

#[utoipa::path(
    post,
    path = "/admin/legal-documents",
    operation_id = "adminPublishLegalDocument",
    tag = "admin-appconfig",
    summary = "Publish a legal document version",
    security(("adminBearer" = [])),
    request_body = AdminPublishLegalDocumentInputBody,
    responses(
        (status = 201, description = "Created", body = AdminPublishLegalDocumentOutputBody),
        ValidationFailed
    )
)]
pub(super) async fn admin_publish_legal_document(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    ctx: RequestContext,
    Json(body): Json<AdminPublishLegalDocumentInputBody>,
) -> HttpResult<(StatusCode, Json<AdminPublishLegalDocumentOutputBody>)> {
    let meta = meta(ctx);
    cases
        .require(
            &admin,
            &meta,
            "adminPublishLegalDocument",
            PermissionKey::AppConfigWrite,
        )
        .await?;
    // A staff member without the permission is refused (and audited) before the body is judged.
    validate_in("body", &body)?;
    let doc = cases
        .publish_legal_document(
            &admin.admin_id,
            PublishInput {
                doc_type: body.doc_type.into(),
                locale: body.locale.into(),
                version: body.version,
                content: body.content,
            },
            meta,
        )
        .await?;
    Ok((
        StatusCode::CREATED,
        Json(AdminPublishLegalDocumentOutputBody {
            document: doc.into(),
        }),
    ))
}
