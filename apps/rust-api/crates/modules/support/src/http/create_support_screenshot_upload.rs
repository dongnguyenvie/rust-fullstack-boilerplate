//! `createSupportScreenshotUpload`: `POST /v1/support-requests/screenshots`.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use rb_kernel_http::{HttpResult, Json, MemberAuth, Valid, ValidationFailed};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use super::schemas::UploadStruct;
use crate::app::{ScreenshotUploadInput, UseCases};
use crate::domain::SCREENSHOT_MAX_BYTES;

const _: () = assert!(SCREENSHOT_MAX_BYTES == 5242880);

// The content types a screenshot may have.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum ContentTypeChoice {
    #[serde(rename = "image/jpeg")]
    Jpeg,
    #[serde(rename = "image/png")]
    Png,
    #[serde(rename = "image/webp")]
    Webp,
    #[serde(rename = "image/heic")]
    Heic,
}

impl ContentTypeChoice {
    fn as_str(self) -> &'static str {
        match self {
            Self::Jpeg => "image/jpeg",
            Self::Png => "image/png",
            Self::Webp => "image/webp",
            Self::Heic => "image/heic",
        }
    }
}

// The body of `createSupportScreenshotUpload`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateSupportScreenshotUploadInputBody {
    #[schema(min_length = 1, max_length = 255)]
    #[validate(length(min = 1, max = 255))]
    filename: String,
    #[schema(inline)]
    content_type: ContentTypeChoice,
    /// Bytes, at most 5 MB
    #[schema(format = Int64, minimum = 1, maximum = 5242880)]
    #[validate(range(min = 1, max = 5242880))]
    file_size: i64,
}

// The response of `createSupportScreenshotUpload`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct CreateSupportScreenshotUploadOutputBody {
    upload: UploadStruct,
}

#[utoipa::path(
    post,
    path = "/support-requests/screenshots",
    operation_id = "createSupportScreenshotUpload",
    tag = "support",
    summary = "Presign a private screenshot upload",
    security(("memberBearer" = [])),
    request_body = CreateSupportScreenshotUploadInputBody,
    responses((status = 201, description = "Created", body = CreateSupportScreenshotUploadOutputBody), ValidationFailed)
)]
pub(super) async fn create_support_screenshot_upload(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Valid(Json(body)): Valid<Json<CreateSupportScreenshotUploadInputBody>>,
) -> HttpResult<(StatusCode, Json<CreateSupportScreenshotUploadOutputBody>)> {
    let u = cases
        .create_support_screenshot_upload(
            &member.user_id,
            ScreenshotUploadInput {
                filename: body.filename,
                content_type: body.content_type.as_str().to_owned(),
                file_size: body.file_size,
            },
        )
        .await?;
    Ok((
        StatusCode::CREATED,
        Json(CreateSupportScreenshotUploadOutputBody { upload: u.into() }),
    ))
}
