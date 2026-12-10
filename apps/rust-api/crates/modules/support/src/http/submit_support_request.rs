//! `submitSupportRequest`: `POST /v1/support-requests`.

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::ValidationRule;
use rb_kernel_http::{HttpError, Json, RequestContext, ValidationFailed, validate_in};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::{Validate, ValidationError};

use super::schemas::{CategoryChoice, PlatformChoice, SupportLocaleChoice, SupportRequest};
use crate::app::{SubmitSupportRequestInput, UseCases};
use crate::domain::{MESSAGE_MAX, MESSAGE_MIN};

// The body of `submitSupportRequest`.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SubmitSupportRequestInputBody {
    #[schema(inline)]
    category: CategoryChoice,
    /// 10 to 2000 characters after trimming
    #[validate(custom(function = "message_length"))]
    message: String,
    /// Required when not signed in
    #[serde(default)]
    #[schema(max_length = 254, nullable = false)]
    #[validate(length(max = 254))]
    email: Option<String>,
    #[serde(default)]
    #[schema(max_length = 32, nullable = false)]
    #[validate(length(max = 32))]
    app_version: Option<String>,
    #[serde(default)]
    #[schema(inline, nullable = false)]
    platform: Option<PlatformChoice>,
    #[serde(default)]
    #[schema(inline, nullable = false)]
    locale: Option<SupportLocaleChoice>,
    /// A confirmed SUPPORT_SCREENSHOT upload of the signed-in member
    #[serde(default)]
    #[schema(format = Uuid, nullable = false)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    attachment_file_id: Option<String>,
}

/// The message bounds of APP-15 hold for the trimmed text (`LENGTH`).
fn message_length(message: &str) -> Result<(), ValidationError> {
    if (MESSAGE_MIN..=MESSAGE_MAX).contains(&message.trim().chars().count()) {
        Ok(())
    } else {
        Err(
            ValidationError::new(ValidationRule::Length.as_str()).with_message(
                format!("expected length between {MESSAGE_MIN} and {MESSAGE_MAX}").into(),
            ),
        )
    }
}

// The response of `submitSupportRequest`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct SubmitSupportRequestOutputBody {
    request: SupportRequest,
}

#[utoipa::path(
    post,
    path = "/support-requests",
    operation_id = "submitSupportRequest",
    tag = "support",
    summary = "Send a support or feedback request (signed in or anonymous)",
    request_body = SubmitSupportRequestInputBody,
    responses((status = 201, description = "Created", body = SubmitSupportRequestOutputBody), ValidationFailed)
)]
pub(super) async fn submit_support_request(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    headers: HeaderMap,
    Json(body): Json<SubmitSupportRequestInputBody>,
) -> Response {
    let auth = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok());
    let user_id = cases.optional_member(auth).await;
    if let Some(wait) = cases
        .submit_retry_after(user_id.as_deref(), &ctx.client.ip)
        .await
    {
        return HttpError(AppError::rate_limited_for(wait)).into_response();
    }
    // Every attempt counts against the limit, a malformed one too: the rules run after it.
    if let Err(e) = validate_in("body", &body) {
        return e.into_response();
    }
    match run(&cases, user_id, body).await {
        Ok(out) => (StatusCode::CREATED, Json(out)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}

async fn run(
    cases: &UseCases,
    user_id: Option<String>,
    body: SubmitSupportRequestInputBody,
) -> Result<SubmitSupportRequestOutputBody, AppError> {
    let row = cases
        .submit_support_request(
            user_id.as_deref(),
            SubmitSupportRequestInput {
                category: body.category.into(),
                message: body.message,
                email: body.email.unwrap_or_default(),
                app_version: body.app_version.unwrap_or_default(),
                platform: body.platform.map(Into::into),
                locale: body
                    .locale
                    .map(|l| rb_kernel_core::enums::Locale::from(l).as_str().to_owned())
                    .unwrap_or_default(),
                attachment_file_id: body.attachment_file_id.unwrap_or_default(),
            },
        )
        .await?;
    Ok(SubmitSupportRequestOutputBody {
        request: row.into(),
    })
}
