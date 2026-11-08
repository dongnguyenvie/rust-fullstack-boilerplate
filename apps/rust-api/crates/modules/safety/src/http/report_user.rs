//! `reportUser`: `POST /v1/safety/reports` (SAF-9..17).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::{ReportContext, ReportReason};
use rb_kernel_core::{AppError, ids};
use rb_kernel_http::{HttpResult, Json, MemberAuth};
use serde::Deserialize;
use utoipa::ToSchema;

use super::schemas::{SafetyOkOutputBody, uuid_error};
use crate::app::{ReportUserInput, UseCases};
use crate::domain::constants::DETAILS_MAX;

// The reasons of a report.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum ReportReasonInput {
    #[serde(rename = "FAKE_PROFILE")]
    FakeProfile,
    #[serde(rename = "INAPPROPRIATE_PHOTOS")]
    InappropriatePhotos,
    #[serde(rename = "INAPPROPRIATE_MESSAGES")]
    InappropriateMessages,
    #[serde(rename = "HARASSMENT")]
    Harassment,
    #[serde(rename = "SPAM_SCAM")]
    SpamScam,
    #[serde(rename = "UNDERAGE")]
    Underage,
    #[serde(rename = "OFFLINE_BEHAVIOR")]
    OfflineBehavior,
    #[serde(rename = "OTHER")]
    Other,
}

impl From<ReportReasonInput> for ReportReason {
    fn from(r: ReportReasonInput) -> Self {
        match r {
            ReportReasonInput::FakeProfile => Self::FakeProfile,
            ReportReasonInput::InappropriatePhotos => Self::InappropriatePhotos,
            ReportReasonInput::InappropriateMessages => Self::InappropriateMessages,
            ReportReasonInput::Harassment => Self::Harassment,
            ReportReasonInput::SpamScam => Self::SpamScam,
            ReportReasonInput::Underage => Self::Underage,
            ReportReasonInput::OfflineBehavior => Self::OfflineBehavior,
            ReportReasonInput::Other => Self::Other,
        }
    }
}

// Where the report was filed from.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum ReportContextInput {
    #[serde(rename = "PROFILE")]
    Profile,
    #[serde(rename = "CHAT")]
    Chat,
}

impl From<ReportContextInput> for ReportContext {
    fn from(c: ReportContextInput) -> Self {
        match c {
            ReportContextInput::Profile => Self::Profile,
            ReportContextInput::Chat => Self::Chat,
        }
    }
}

// The member to report and why.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = ReportUserInput)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReportUserInputBody {
    #[schema(format = Uuid)]
    user_id: String,
    #[schema(inline)]
    reason: ReportReasonInput,
    /// Required for OTHER
    #[schema(max_length = 500, nullable = false)]
    details: Option<String>,
    #[schema(inline)]
    context: ReportContextInput,
    #[schema(format = Uuid, nullable = false)]
    conversation_id: Option<String>,
}

#[utoipa::path(
    post,
    path = "/safety/reports",
    operation_id = "reportUser",
    tag = "safety",
    summary = "Reports a member and blocks them (SAF-9..17)",
    request_body = ReportUserInputBody,
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = SafetyOkOutputBody))
)]
pub(super) async fn report_user(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    Json(body): Json<ReportUserInputBody>,
) -> HttpResult<Json<SafetyOkOutputBody>> {
    let mut errs = Vec::new();
    if !ids::valid(&body.user_id) {
        errs.push(uuid_error("body.userId"));
    }
    if let Some(d) = &body.details
        && d.chars().count() > DETAILS_MAX
    {
        errs.push(rb_kernel_core::FieldError::new(
            "body.details",
            format!("expected length <= {DETAILS_MAX}"),
        ));
    }
    if let Some(c) = &body.conversation_id
        && !ids::valid(c)
    {
        errs.push(uuid_error("body.conversationId"));
    }
    if !errs.is_empty() {
        return Err(AppError::validation(errs).into());
    }
    cases
        .report_user(
            &m.user_id,
            ReportUserInput {
                user_id: body.user_id,
                reason: body.reason.into(),
                details: body.details.unwrap_or_default(),
                context: body.context.into(),
                conversation_id: body.conversation_id,
            },
        )
        .await?;
    Ok(Json(SafetyOkOutputBody::new()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/safety/reports answers {ok:true}, 400 DETAILS_REQUIRED for OTHER without a note, 400 INVALID_TARGET, 404, 429 on the 11th in a day, 422 on a bad reason, context, uuid or a 501-char note, 401 without a session"]
    fn report_user_http() {}
}
