//! DTOs shared by the operations of the module.

use chrono::{DateTime, Utc};
use rb_kernel_core::enums::ModerationActionType;
use rb_kernel_core::{AppError, FieldError};
use rb_kernel_http::RequestContext;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::app::{BanEntryView, Meta};
use crate::domain::Action as ActionRow;

/// The huma validation error of a field.
pub fn invalid(location: &str, message: &str) -> AppError {
    AppError::validation([FieldError::new(location, message)])
}

/// Where the request came from, for the audit row.
pub fn meta(ctx: &RequestContext) -> Meta {
    let some = |s: &str| (!s.is_empty()).then(|| s.to_owned());
    Meta {
        request_id: some(&ctx.request_id),
        ip: some(&ctx.client.ip),
        user_agent: some(&ctx.client.user_agent),
    }
}

// `ModerationActionType` on the wire.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
#[schema(as = ModerationActionType)]
pub enum ActionTypeChoice {
    #[serde(rename = "WARN")]
    Warn,
    #[serde(rename = "SUSPEND")]
    Suspend,
    #[serde(rename = "BAN")]
    Ban,
    #[serde(rename = "RESTORE")]
    Restore,
}

impl From<ActionTypeChoice> for ModerationActionType {
    fn from(c: ActionTypeChoice) -> Self {
        match c {
            ActionTypeChoice::Warn => Self::Warn,
            ActionTypeChoice::Suspend => Self::Suspend,
            ActionTypeChoice::Ban => Self::Ban,
            ActionTypeChoice::Restore => Self::Restore,
        }
    }
}

fn action_type(s: &str) -> ActionTypeChoice {
    match s {
        "SUSPEND" => ActionTypeChoice::Suspend,
        "BAN" => ActionTypeChoice::Ban,
        "RESTORE" => ActionTypeChoice::Restore,
        _ => ActionTypeChoice::Warn,
    }
}

// A moderation action.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = Action)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ActionBody {
    id: String,
    user_id: String,
    r#type: ActionTypeChoice,
    reason: String,
    note: String,
    #[schema(required = true)]
    expires_at: Option<DateTime<Utc>>,
    #[schema(required = true)]
    actor_id: Option<String>,
    #[schema(required = true)]
    report_id: Option<String>,
    #[schema(required = true)]
    acknowledged_at: Option<DateTime<Utc>>,
    created_at: DateTime<Utc>,
}

impl From<ActionRow> for ActionBody {
    fn from(a: ActionRow) -> Self {
        Self {
            r#type: action_type(&a.r#type),
            id: a.id,
            user_id: a.user_id,
            reason: a.reason,
            note: a.note,
            expires_at: a.expires_at,
            actor_id: a.actor_id,
            report_id: a.report_id,
            acknowledged_at: a.acknowledged_at,
            created_at: a.created_at,
        }
    }
}

// The body of `adminModerateUser`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = ActionOutput)]
#[serde(deny_unknown_fields)]
pub struct ActionOutputBody {
    #[schema(inline)]
    pub action: ActionBody,
}

// The body of `adminModerationActions`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = ActionsOutput)]
#[serde(deny_unknown_fields)]
pub struct ActionsOutputBody {
    #[schema(nullable = true)]
    pub actions: Vec<ActionBody>,
}

// The `ok` answer of the module.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = ModerationOKOutput)]
#[serde(deny_unknown_fields)]
pub struct ModerationOkOutputBody {
    ok: bool,
}

impl ModerationOkOutputBody {
    pub fn new() -> Self {
        Self { ok: true }
    }
}

// A banned value, by its hash prefix only.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = BanEntry)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BanEntryBody {
    id: String,
    kind: BanKindChoice,
    hash_prefix: String,
    reason: String,
    #[schema(required = true)]
    user_id: Option<String>,
    #[schema(required = true)]
    actor_id: Option<String>,
    #[schema(required = true)]
    actor_email: Option<String>,
    #[schema(required = true)]
    action_id: Option<String>,
    created_at: DateTime<Utc>,
}

impl From<BanEntryView> for BanEntryBody {
    fn from(v: BanEntryView) -> Self {
        let e = v.entry;
        Self {
            kind: BanKindChoice::of(&e.kind),
            id: e.id,
            hash_prefix: v.hash_prefix,
            reason: e.reason,
            user_id: e.user_id,
            actor_id: e.actor_id,
            actor_email: v.actor_email,
            action_id: e.action_id,
            created_at: e.created_at,
        }
    }
}

// The kind of a ban entry.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum BanKindChoice {
    #[serde(rename = "EMAIL")]
    Email,
    #[serde(rename = "PROVIDER_SUBJECT")]
    ProviderSubject,
    #[serde(rename = "PHONE")]
    Phone,
}

impl BanKindChoice {
    fn of(s: &str) -> Self {
        match s {
            "PROVIDER_SUBJECT" => Self::ProviderSubject,
            "PHONE" => Self::Phone,
            _ => Self::Email,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Email => "EMAIL",
            Self::ProviderSubject => "PROVIDER_SUBJECT",
            Self::Phone => "PHONE",
        }
    }
}

// The body of `adminAddBanEntry`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = BanEntryOutput)]
#[serde(deny_unknown_fields)]
pub struct BanEntryOutputBody {
    #[schema(inline)]
    pub entry: BanEntryBody,
}

// `pageInfo` of a page.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ModerationPageInfo {
    pub has_next_page: bool,
    pub has_previous_page: bool,
    #[schema(required = true)]
    pub start_cursor: Option<String>,
    #[schema(required = true)]
    pub end_cursor: Option<String>,
}
