//! Shapes shared by several operations, the consent extractor and the manual validation that Go
//! leaves to huma.

use std::sync::Arc;

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use chrono::{DateTime, Utc};
use rb_kernel_core::enums::Locale;
use rb_kernel_core::{AppError, FieldError};
use rb_kernel_http::{HttpError, MemberAuth};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::app::{Me, MemberRow, UseCases};

/// The signed-in member who also holds the current consent: `MemberAuth`, then the consent guard,
/// in Go's order (ACC-27). Every operation of this module takes it.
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

/// A 422 for one refused field, as huma answers.
pub fn invalid(location: &str, message: &str) -> AppError {
    AppError::validation([FieldError::new(location, message)])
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
