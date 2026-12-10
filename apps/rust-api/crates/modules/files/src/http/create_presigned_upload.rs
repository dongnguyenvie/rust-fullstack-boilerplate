//! `createPresignedUpload`: `POST /v1/files/uploads`.

use std::collections::BTreeMap;
use std::sync::{Arc, LazyLock};

use axum::extract::State;
use axum::http::StatusCode;
use chrono::{DateTime, Utc};
use rb_kernel_http::{HttpResult, Json, MemberAuth, Valid, ValidationFailed};
use regex::Regex;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::{FeatureChoice, File, file_of};
use crate::app::{PresignInput, UseCases};
use crate::domain::UPLOAD_MAX_BYTES;

/// The `pattern` of `CreatePresignedUploadBody.folder`.
static FOLDER: LazyLock<Regex> = LazyLock::new(|| {
    #[allow(clippy::expect_used)]
    Regex::new(r"^[a-zA-Z0-9/_-]{1,100}$").expect("a valid pattern")
});

// The rule and the schema below spell the domain's bound (`validator` takes a literal).
const _: () = assert!(UPLOAD_MAX_BYTES == 20971520);

// The body of `createPresignedUpload`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreatePresignedUploadBody {
    #[schema(min_length = 1, max_length = 255)]
    #[validate(length(min = 1, max = 255))]
    filename: String,
    #[schema(pattern = r"^[a-zA-Z0-9/_-]{1,100}$", nullable = false)]
    #[validate(regex(
        path = *FOLDER,
        message = "expected string to match pattern ^[a-zA-Z0-9/_-]{1,100}$"
    ))]
    folder: Option<String>,
    content_type: String,
    /// Bytes
    #[schema(format = Int64, minimum = 1, maximum = 20971520)]
    #[validate(range(min = 1, max = 20971520))]
    file_size: i64,
    #[schema(inline)]
    feature_type: FeatureChoice,
    #[serde(default)]
    #[schema(nullable = false)]
    is_public: Option<bool>,
    /// Seconds the upload URL lives
    #[schema(format = Int64, minimum = 60, maximum = 3600, nullable = false)]
    #[validate(range(min = 60, max = 3600))]
    expires_in: Option<i64>,
}

// A presigned direct upload.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PresignedUpload {
    file: File,
    upload_url: String,
    method: String,
    /// Headers the PUT must carry
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    #[schema(nullable = false)]
    headers: BTreeMap<String, String>,
    #[schema(format = Int64)]
    expires_in: i64,
    expires_at: DateTime<Utc>,
}

// The response of `createPresignedUpload`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct CreatePresignedUploadOutputBody {
    upload: PresignedUpload,
}

#[utoipa::path(
    post,
    path = "/files/uploads",
    operation_id = "createPresignedUpload",
    tag = "files",
    summary = "Presign a direct upload",
    security(("memberBearer" = [])),
    request_body = CreatePresignedUploadBody,
    responses((status = 201, description = "Created", body = CreatePresignedUploadOutputBody), ValidationFailed)
)]
pub(super) async fn create_presigned_upload(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Valid(Json(body)): Valid<Json<CreatePresignedUploadBody>>,
) -> HttpResult<(StatusCode, Json<CreatePresignedUploadOutputBody>)> {
    let p = cases
        .create_presigned_upload(
            &member.user_id,
            PresignInput {
                filename: body.filename,
                folder: body.folder.unwrap_or_default(),
                content_type: body.content_type,
                file_size: body.file_size,
                feature_type: body.feature_type.into(),
                is_public: body.is_public.unwrap_or(false),
                expires_in: body.expires_in.unwrap_or(0),
            },
        )
        .await?;
    Ok((
        StatusCode::CREATED,
        Json(CreatePresignedUploadOutputBody {
            upload: PresignedUpload {
                file: file_of(&cases, p.file),
                upload_url: p.upload_url,
                method: p.method,
                headers: p.headers,
                expires_in: p.expires_in,
                expires_at: p.expires_at,
            },
        }),
    ))
}
