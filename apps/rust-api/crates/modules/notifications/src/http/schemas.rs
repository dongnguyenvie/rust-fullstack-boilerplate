//! DTOs shared by the operations of the module.

use chrono::{DateTime, Utc};
use rb_kernel_core::enums::{CampaignSegment, CampaignStatus, ValidationRule};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::{Validate, ValidationError};

use crate::domain::Preferences;
use crate::domain::campaign::{CampaignContent as Content, CampaignStats as Stats, CampaignView};

pub use rb_kernel_http::OkAckOutputBody;

/// Push toggles per notification type (NTF-13).
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPreferences {
    new_message: bool,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct NotificationPreferencesOutputBody {
    preferences: NotificationPreferences,
}

impl From<Preferences> for NotificationPreferencesOutputBody {
    fn from(p: Preferences) -> Self {
        Self {
            preferences: NotificationPreferences {
                new_message: p.new_message,
            },
        }
    }
}

/// `CampaignSegment` on the wire.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum SegmentChoice {
    #[serde(rename = "ALL_OPTED_IN")]
    AllOptedIn,
    #[serde(rename = "INACTIVE_14_DAYS")]
    Inactive14Days,
    #[serde(rename = "INACTIVE_30_DAYS")]
    Inactive30Days,
    #[serde(rename = "ONBOARDING_UNFINISHED")]
    OnboardingUnfinished,
}

impl From<SegmentChoice> for CampaignSegment {
    fn from(c: SegmentChoice) -> Self {
        match c {
            SegmentChoice::AllOptedIn => Self::AllOptedIn,
            SegmentChoice::Inactive14Days => Self::Inactive14Days,
            SegmentChoice::Inactive30Days => Self::Inactive30Days,
            SegmentChoice::OnboardingUnfinished => Self::OnboardingUnfinished,
        }
    }
}

impl From<CampaignSegment> for SegmentChoice {
    fn from(c: CampaignSegment) -> Self {
        match c {
            CampaignSegment::AllOptedIn => Self::AllOptedIn,
            CampaignSegment::Inactive14Days => Self::Inactive14Days,
            CampaignSegment::Inactive30Days => Self::Inactive30Days,
            CampaignSegment::OnboardingUnfinished => Self::OnboardingUnfinished,
        }
    }
}

/// `CampaignStatus` on the wire.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum CampaignStatusChoice {
    #[serde(rename = "DRAFT")]
    Draft,
    #[serde(rename = "SCHEDULED")]
    Scheduled,
    #[serde(rename = "SENDING")]
    Sending,
    #[serde(rename = "SENT")]
    Sent,
    #[serde(rename = "CANCELLED")]
    Cancelled,
}

impl From<CampaignStatus> for CampaignStatusChoice {
    fn from(c: CampaignStatus) -> Self {
        match c {
            CampaignStatus::Draft => Self::Draft,
            CampaignStatus::Scheduled => Self::Scheduled,
            CampaignStatus::Sending => Self::Sending,
            CampaignStatus::Sent => Self::Sent,
            CampaignStatus::Cancelled => Self::Cancelled,
        }
    }
}

/// The content of a campaign (MKT-7).
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CampaignContent {
    #[schema(min_length = 1, max_length = 120)]
    #[validate(length(min = 1, max = 120))]
    name: String,
    #[schema(inline)]
    segment: SegmentChoice,
    #[schema(min_length = 1, max_length = 150)]
    #[validate(length(min = 1, max = 150))]
    subject_en: String,
    #[schema(min_length = 1, max_length = 150)]
    #[validate(length(min = 1, max = 150))]
    subject_vi: String,
    #[serde(default)]
    #[schema(max_length = 200, nullable = false)]
    #[validate(length(max = 200))]
    preview_en: Option<String>,
    #[serde(default)]
    #[schema(max_length = 200, nullable = false)]
    #[validate(length(max = 200))]
    preview_vi: Option<String>,
    #[schema(min_length = 1, max_length = 5000)]
    #[validate(length(min = 1, max = 5000))]
    body_en: String,
    #[schema(min_length = 1, max_length = 5000)]
    #[validate(length(min = 1, max = 5000))]
    body_vi: String,
    #[serde(default)]
    #[schema(max_length = 40, nullable = false)]
    #[validate(length(max = 40))]
    cta_label_en: Option<String>,
    #[serde(default)]
    #[schema(max_length = 40, nullable = false)]
    #[validate(length(max = 40))]
    cta_label_vi: Option<String>,
    #[serde(default)]
    #[schema(schema_with = cta_url_schema)]
    #[validate(length(max = 500), custom(function = "empty_or_uri"))]
    cta_url: Option<String>,
}

/// `ctaUrl`: a string of at most 500 characters in `uri` format.
fn cta_url_schema() -> utoipa::openapi::Object {
    use utoipa::openapi::schema::{SchemaFormat, Type};
    utoipa::openapi::ObjectBuilder::new()
        .schema_type(Type::String)
        .format(Some(SchemaFormat::Custom("uri".to_string())))
        .max_length(Some(500))
        .build()
}

fn is_uri(v: &str) -> bool {
    match v.split_once(':') {
        Some((scheme, rest)) => {
            !rest.is_empty()
                && scheme
                    .chars()
                    .next()
                    .is_some_and(|c| c.is_ascii_alphabetic())
                && scheme
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'))
                && !v.chars().any(char::is_whitespace)
        }
        None => false,
    }
}

/// An empty `ctaUrl` is none; anything else is a URI.
fn empty_or_uri(v: &str) -> Result<(), ValidationError> {
    if v.is_empty() || is_uri(v) {
        Ok(())
    } else {
        Err(ValidationError::new(ValidationRule::Url.as_str()))
    }
}

impl CampaignContent {
    /// The content, a field left out as the empty string.
    pub fn into_domain(self) -> Content {
        Content {
            name: self.name,
            segment: self.segment.into(),
            subject_en: self.subject_en,
            subject_vi: self.subject_vi,
            preview_en: self.preview_en.unwrap_or_default(),
            preview_vi: self.preview_vi.unwrap_or_default(),
            body_en: self.body_en,
            body_vi: self.body_vi,
            cta_label_en: self.cta_label_en.unwrap_or_default(),
            cta_label_vi: self.cta_label_vi.unwrap_or_default(),
            cta_url: self.cta_url.unwrap_or_default(),
        }
    }
}

/// The delivery counts of a campaign (MKT-18).
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct CampaignStats {
    #[schema(format = Int64)]
    recipients: i64,
    #[schema(format = Int64)]
    queued: i64,
    #[schema(format = Int64)]
    sent: i64,
    #[schema(format = Int64)]
    skipped: i64,
    #[schema(format = Int64)]
    failed: i64,
    #[schema(format = Int64)]
    opened: i64,
}

impl From<Stats> for CampaignStats {
    fn from(s: Stats) -> Self {
        Self {
            recipients: s.recipients,
            queued: s.queued,
            sent: s.sent,
            skipped: s.skipped,
            failed: s.failed,
            opened: s.opened,
        }
    }
}

/// A campaign with its delivery counts.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Campaign {
    id: String,
    name: String,
    #[schema(inline)]
    segment: SegmentChoice,
    #[schema(inline)]
    status: CampaignStatusChoice,
    subject_en: String,
    subject_vi: String,
    preview_en: String,
    preview_vi: String,
    body_en: String,
    body_vi: String,
    #[schema(required = true)]
    cta_label_en: Option<String>,
    #[schema(required = true)]
    cta_label_vi: Option<String>,
    #[schema(required = true)]
    cta_url: Option<String>,
    #[schema(required = true)]
    scheduled_at: Option<DateTime<Utc>>,
    #[schema(required = true)]
    started_at: Option<DateTime<Utc>>,
    #[schema(required = true)]
    finished_at: Option<DateTime<Utc>>,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
    stats: CampaignStats,
}

impl From<CampaignView> for Campaign {
    fn from(v: CampaignView) -> Self {
        let c = v.campaign;
        Self {
            id: c.id,
            name: c.name,
            segment: c.segment.into(),
            status: c.status.into(),
            subject_en: c.subject_en,
            subject_vi: c.subject_vi,
            preview_en: c.preview_en,
            preview_vi: c.preview_vi,
            body_en: c.body_en,
            body_vi: c.body_vi,
            cta_label_en: c.cta_label_en,
            cta_label_vi: c.cta_label_vi,
            cta_url: c.cta_url,
            scheduled_at: c.scheduled_at,
            started_at: c.started_at,
            finished_at: c.finished_at,
            created_at: c.created_at,
            updated_at: c.updated_at,
            stats: v.stats.into(),
        }
    }
}

/// The response of the operations that answer one campaign.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct AdminCampaignOutputBody {
    pub(super) campaign: Campaign,
}

impl From<CampaignView> for AdminCampaignOutputBody {
    fn from(v: CampaignView) -> Self {
        Self { campaign: v.into() }
    }
}

/// `en` or `vi`, the locale of a preview or a test send.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema)]
pub enum CampaignLocaleChoice {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

impl CampaignLocaleChoice {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Vi => "vi",
        }
    }
}
