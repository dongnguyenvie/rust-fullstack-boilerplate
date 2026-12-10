//! Shapes shared by several operations, the consent extractor and the client of a request.

use std::sync::Arc;

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use chrono::{DateTime, Utc};
pub use port::schemas::{AuthPayloadBody as AuthPayload, DeviceInputBody as DeviceInput};
use rb_kernel_core::AppError;
use rb_kernel_http::{HttpError, MemberAuth, RequestContext};
use rb_mod_auth_port as port;
use serde::Serialize;
use utoipa::ToSchema;
use validator::Validate;

use crate::app::UseCases;
use crate::domain::clip_user_agent;

/// The signed-in member who also holds the current consent: `MemberAuth`, then the consent guard,
/// in that order (ACC-27).
pub struct ConsentedMember {
    pub user_id: String,
    pub session_id: String,
}

impl FromRequestParts<Arc<UseCases>> for ConsentedMember {
    type Rejection = HttpError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &Arc<UseCases>,
    ) -> Result<Self, Self::Rejection> {
        let MemberAuth(m) = MemberAuth::from_request_parts(parts, state).await?;
        state.require_consent(&m.user_id).await?;
        Ok(Self {
            user_id: m.user_id,
            session_id: m.session_id,
        })
    }
}

/// The client of the request as sessions and consent rows store it: the user agent clipped to 300
/// bytes, `unknown` for a missing address.
pub fn client_meta(ctx: &RequestContext) -> port::ClientMeta {
    let ip = if ctx.client.ip.is_empty() {
        "unknown".to_owned()
    } else {
        ctx.client.ip.clone()
    };
    port::ClientMeta {
        ip,
        user_agent: clip_user_agent(&ctx.client.user_agent),
    }
}

pub use rb_kernel_http::OkOutputBody;

// The response of an operation that opens or refreshes a session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct SessionOutputBody {
    session: AuthPayload,
}

impl From<port::AuthPayload> for SessionOutputBody {
    fn from(p: port::AuthPayload) -> Self {
        Self { session: p.into() }
    }
}

/// 429 `RATE_LIMITED` with `Retry-After` in whole seconds, rounded up.
pub fn rate_limited(wait: std::time::Duration) -> axum::response::Response {
    use axum::response::IntoResponse;
    HttpError(AppError::rate_limited_for(wait)).into_response()
}

// The language of a code message.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, serde::Deserialize, ToSchema)]
#[schema(default = "en")]
pub enum OtpLocale {
    #[default]
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

impl From<OtpLocale> for rb_kernel_core::enums::Locale {
    fn from(l: OtpLocale) -> Self {
        match l {
            OtpLocale::En => Self::En,
            OtpLocale::Vi => Self::Vi,
        }
    }
}

// A sign-in code was sent.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct OtpChallenge {
    challenge_id: String,
    resend_available_at: DateTime<Utc>,
}

impl From<port::OtpChallenge> for OtpChallenge {
    fn from(c: port::OtpChallenge) -> Self {
        Self {
            challenge_id: c.challenge_id,
            resend_available_at: c.resend_available_at,
        }
    }
}

// The Terms and Privacy versions accepted with a sign-up.
#[derive(Debug, serde::Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ConsentInput {
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    terms_version: String,
    #[schema(max_length = 32)]
    #[validate(length(max = 32))]
    privacy_version: String,
}

impl From<ConsentInput> for crate::app::LegalVersions {
    fn from(c: ConsentInput) -> Self {
        Self {
            terms: c.terms_version,
            privacy: c.privacy_version,
        }
    }
}

// Signs in with a code.
#[derive(Debug, serde::Deserialize, ToSchema, Validate)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VerifyOtpInput {
    #[schema(format = Uuid)]
    #[validate(custom(function = "rb_kernel_core::validate::rule::uuid"))]
    pub challenge_id: String,
    #[schema(max_length = 16)]
    #[validate(length(max = 16))]
    pub code: String,
    #[schema(nullable = false)]
    #[validate(nested)]
    pub consent: Option<ConsentInput>,
    #[validate(nested)]
    pub device: DeviceInput,
}

impl VerifyOtpInput {
    /// The challenge id, code and sign-in context.
    pub fn into_parts(self, ctx: &RequestContext) -> (String, String, crate::app::SignInContext) {
        let sc = sign_in_context(self.consent, self.device, ctx);
        (self.challenge_id, self.code, sc)
    }
}

/// The consent and device of a sign-in body with the request's client.
pub fn sign_in_context(
    consent: Option<ConsentInput>,
    device: DeviceInput,
    ctx: &RequestContext,
) -> crate::app::SignInContext {
    crate::app::SignInContext {
        consent: consent.map(Into::into),
        device: port::DeviceInput {
            device_id: device.device_id,
            platform: device.platform.as_str().to_owned(),
            device_name: device.device_name,
            app_version: device.app_version,
        },
        meta: client_meta(ctx),
    }
}

// The response of a code request.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct RequestOtpOutputBody {
    pub challenge: OtpChallenge,
}
