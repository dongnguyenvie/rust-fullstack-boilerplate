//! Shapes shared by several operations and the consent extractor. Request rules are declared on
//! the DTOs and checked by `rb_kernel_http::Valid` (ENG-604).

use std::sync::{Arc, LazyLock};

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use chrono::{DateTime, Utc};
use rb_kernel_core::enums::{Locale, ValidationRule};
use rb_kernel_http::{HttpError, MemberAuth};
use regex::Regex;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::{Validate, ValidationError};

use crate::app::{
    ContactChangeRequest as ContactChange, Me, MemberIdentity as IdentityRow, MemberRow, UseCases,
};

/// The signed-in member who also holds the current consent: `MemberAuth`, then the consent guard,
/// in that order (ACC-27). Every operation of this module takes it.
pub struct ConsentedMember {
    pub user_id: String,
}

impl FromRequestParts<Arc<UseCases>> for ConsentedMember {
    type Rejection = HttpError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &Arc<UseCases>,
    ) -> Result<Self, Self::Rejection> {
        let MemberAuth(m) = MemberAuth::from_request_parts(parts, state).await?;
        state.require_consent(&m.user_id).await?;
        Ok(Self { user_id: m.user_id })
    }
}

// The onboarding status of an account.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct OnboardingStatus {
    completed: bool,
    next_step: String,
}

// My account.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MyAccount {
    id: String,
    #[schema(required = true)]
    email: Option<String>,
    #[schema(required = true)]
    phone: Option<String>,
    status: String,
    #[schema(required = true)]
    first_name: Option<String>,
    time_zone: String,
    locale: String,
    #[schema(required = true)]
    onboarding_completed_at: Option<DateTime<Utc>>,
    onboarding: OnboardingStatus,
}

impl From<Me> for MyAccount {
    fn from(m: Me) -> Self {
        Self {
            id: m.id,
            email: m.email,
            phone: m.phone,
            status: m.status,
            first_name: m.first_name,
            time_zone: m.time_zone,
            locale: m.locale,
            onboarding_completed_at: m.onboarding_completed_at,
            onboarding: OnboardingStatus {
                completed: m.onboarding.completed,
                next_step: m.onboarding.next_step.as_str().to_owned(),
            },
        }
    }
}

// The response of `me`, `updateOnboarding`, `completeOnboarding` and `updateLocale`.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct MeOutputBody {
    me: MyAccount,
}

impl From<Me> for MeOutputBody {
    fn from(m: Me) -> Self {
        Self { me: m.into() }
    }
}

// A member of the directory.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MemberCard {
    id: String,
    name: String,
    #[schema(required = true)]
    photo_url: Option<String>,
}

impl From<MemberRow> for MemberCard {
    fn from(m: MemberRow) -> Self {
        Self {
            id: m.id,
            name: m.name,
            photo_url: m.photo_url,
        }
    }
}

// `Locale` on the wire.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum LocaleChoice {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

impl From<LocaleChoice> for Locale {
    fn from(l: LocaleChoice) -> Self {
        match l {
            LocaleChoice::En => Self::En,
            LocaleChoice::Vi => Self::Vi,
        }
    }
}

// One linked sign-in method.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MemberIdentity {
    id: String,
    provider: String,
    #[schema(required = true)]
    email: Option<String>,
    /// E.164, PHONE identity only
    #[schema(required = true)]
    phone: Option<String>,
    created_at: DateTime<Utc>,
}

impl From<IdentityRow> for MemberIdentity {
    fn from(i: IdentityRow) -> Self {
        Self {
            id: i.id,
            provider: i.provider,
            email: i.email,
            phone: i.phone,
            created_at: i.created_at,
        }
    }
}

// The linked identity.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct IdentityOutputBody {
    identity: MemberIdentity,
}

impl From<IdentityRow> for IdentityOutputBody {
    fn from(i: IdentityRow) -> Self {
        Self { identity: i.into() }
    }
}

// A pending change of email or phone.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContactChangeRequest {
    resend_available_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
}

// The pending change.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct ContactChangeOutputBody {
    request: ContactChangeRequest,
}

impl From<ContactChange> for ContactChangeOutputBody {
    fn from(r: ContactChange) -> Self {
        Self {
            request: ContactChangeRequest {
                resend_available_at: r.resend_available_at,
                expires_at: r.expires_at,
            },
        }
    }
}

/// The 6-digit code, blanks around it allowed (the `pattern` of `ConfirmCodeInput.code`).
static CONFIRM_CODE: LazyLock<Regex> = LazyLock::new(|| {
    #[allow(clippy::expect_used)]
    Regex::new(r"^\s*\d{6}\s*$").expect("a valid pattern")
});

// The 6-digit code.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct ConfirmCodeInput {
    #[schema(pattern = r"^\s*\d{6}\s*$")]
    #[validate(regex(
        path = *CONFIRM_CODE,
        message = r"expected string to match pattern ^\s*\d{6}\s*$"
    ))]
    pub code: String,
}

/// A country code of two letters, or empty (read as none): `LENGTH`.
pub fn empty_or_two(s: &str) -> Result<(), ValidationError> {
    if s.is_empty() || s.chars().count() == 2 {
        Ok(())
    } else {
        Err(ValidationError::new(ValidationRule::Length.as_str())
            .with_message("expected length 2".into()))
    }
}

// The language of a code message.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum OtpLocaleInput {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

impl From<OtpLocaleInput> for Locale {
    fn from(l: OtpLocaleInput) -> Self {
        match l {
            OtpLocaleInput::En => Self::En,
            OtpLocaleInput::Vi => Self::Vi,
        }
    }
}
