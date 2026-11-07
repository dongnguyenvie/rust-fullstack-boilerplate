//! Entities, constants and rules of the auth module, no IO (Go `model/` and `biz/member_rules.go`).

use std::time::Duration;

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chrono::{DateTime, SecondsFormat, TimeDelta, Utc};
use rb_kernel_core::enums::MemberStatus;
use rb_kernel_core::{AppError, codes};
use rb_mod_auth_port::AuthUser;
use rb_mod_users_port::AuthMember;

mod errors;

pub use errors::*;

/// How long a validated session stays cached (Go `ActiveCacheTTL`).
pub const ACTIVE_CACHE_TTL: Duration = Duration::from_secs(60);
/// How long a held consent stays cached (Go `ConsentCacheTTL`).
pub const CONSENT_CACHE_TTL: Duration = Duration::from_secs(5 * 60);
/// `last_active_at` is written at most once per window (Go `LastActiveThrottle`, ENG-575).
pub const LAST_ACTIVE_THROTTLE: Duration = Duration::from_secs(5 * 60);
/// A restore token lives this long (Go `RestoreTokenTTL`, ACC-62).
pub const RESTORE_TOKEN_TTL: Duration = Duration::from_secs(15 * 60);
/// How long a deleted account can be restored (Go `DeletionGraceDays`, ACC-61, ACC-62).
pub const DELETION_GRACE_DAYS: i64 = 30;
/// `refreshSession` hits per IP and window (Go `PublicRefreshRateLimit`).
pub const PUBLIC_REFRESH_RATE_LIMIT: u32 = 100;
/// The window of the public rate limits (Go `PublicRateWindow`).
pub const PUBLIC_RATE_WINDOW: Duration = Duration::from_secs(10 * 60);
/// A phone-only account has a synthetic email with this suffix; it is never shown.
pub const PHONE_EMAIL_SUFFIX: &str = "@phone.invalid";
/// Go truncates the stored user agent to this many characters.
pub const USER_AGENT_MAX: usize = 300;

/// A row of `sessions` (Go `model.Session`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Session {
    pub id: String,
    pub user_id: String,
    pub device_id: String,
    pub device_name: Option<String>,
    pub platform: String,
    pub app_version: Option<String>,
    pub refresh_token_hash: String,
    pub previous_refresh_token_hash: Option<String>,
    pub expires_at: DateTime<Utc>,
    pub last_used_at: DateTime<Utc>,
    pub revoked_at: Option<DateTime<Utc>>,
    pub ip: Option<String>,
    pub user_agent: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// A row of `consents` (Go `model.Consent`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Consent {
    pub id: String,
    pub user_id: String,
    pub document: String,
    pub version: String,
    pub accepted_at: DateTime<Utc>,
    pub ip: Option<String>,
    pub user_agent: Option<String>,
    pub platform: Option<String>,
    pub app_version: Option<String>,
    pub created_at: DateTime<Utc>,
}

/// The cache key of a validated session.
pub fn session_cache_key(session_id: &str) -> String {
    format!("auth-session:{session_id}")
}

/// The cache key of a held consent for the current versions.
pub fn consent_cache_key(user_id: &str, terms: &str, privacy: &str) -> String {
    format!("auth-consent:{user_id}:{terms}:{privacy}")
}

/// The cache key of the last-active throttle.
pub fn last_active_key(user_id: &str) -> String {
    format!("last-active:{user_id}")
}

/// The cache key holding the member id of a restore token.
pub fn restore_key(token: &str) -> String {
    format!(
        "account-restore:{}",
        rb_infra_security::sha256_hex(token.as_bytes())
    )
}

/// The cache key that burns a restore token once.
pub fn restore_burn_key(token: &str) -> String {
    format!(
        "account-restore-burn:{}",
        rb_infra_security::sha256_hex(token.as_bytes())
    )
}

/// The hash a refresh token is stored as.
pub fn hash_token(token: &str) -> String {
    rb_infra_security::sha256_hex(token.as_bytes())
}

/// 32 random bytes, base64 URL without padding (Go `newRefreshToken`).
pub fn new_opaque_token() -> String {
    let mut b = [0u8; 32];
    rand::fill(&mut b[..]);
    URL_SAFE_NO_PAD.encode(b)
}

/// `None` for an empty string (Go `strPtr`).
pub fn non_empty(s: &str) -> Option<String> {
    (!s.is_empty()).then(|| s.to_owned())
}

/// The user agent as stored: at most [`USER_AGENT_MAX`] bytes, cut at a character boundary.
pub fn clip_user_agent(ua: &str) -> String {
    if ua.len() <= USER_AGENT_MAX {
        return ua.to_owned();
    }
    let mut end = USER_AGENT_MAX;
    while !ua.is_char_boundary(end) {
        end -= 1;
    }
    ua[..end].to_owned()
}

/// A time as Go writes it in JSON (RFC 3339, UTC, `Z`).
fn wire_time(t: DateTime<Utc>) -> String {
    t.to_rfc3339_opts(SecondsFormat::AutoSi, true)
}

/// Refuses a member who may not sign in (Go `assertSignInAllowed`): banned, suspended until later
/// (or for good), or deleted.
pub fn assert_sign_in_allowed(m: &AuthMember, now: DateTime<Utc>) -> Result<(), AppError> {
    if m.status == MemberStatus::Banned.as_str() {
        return Err(AppError::forbidden(codes::ACCOUNT_BANNED, "account banned"));
    }
    if m.status == MemberStatus::Suspended.as_str() && m.suspended_until.is_none_or(|u| u > now) {
        return Err(
            AppError::forbidden(codes::ACCOUNT_SUSPENDED, "account suspended")
                .with_extra("until", m.suspended_until.map(wire_time)),
        );
    }
    if m.status == MemberStatus::Deleted.as_str() || m.deleted_at.is_some() {
        let purge_at = m
            .deleted_at
            .map(|d| wire_time(d + TimeDelta::days(DELETION_GRACE_DAYS)));
        return Err(AppError::forbidden(
            codes::ACCOUNT_PENDING_DELETION,
            "account pending deletion",
        )
        .with_extra("purgeAt", purge_at));
    }
    Ok(())
}

/// A status the member token check refuses like a revoked session (Go `memberRefused`, ACC-36).
pub fn member_refused(status: &str) -> bool {
    status == MemberStatus::Deleted.as_str()
        || status == MemberStatus::Suspended.as_str()
        || status == MemberStatus::Banned.as_str()
}

/// The member of a session payload (Go `toAuthUser`): a phone account's synthetic email is hidden.
pub fn to_auth_user(m: &AuthMember) -> AuthUser {
    AuthUser {
        id: m.id.clone(),
        email: (!m.email.ends_with(PHONE_EMAIL_SUFFIX)).then(|| m.email.clone()),
        name: m.name.clone(),
        status: m.status.clone(),
    }
}

/// A row of `identities` (Go `model.Identity`): one sign-in method of a member.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Identity {
    pub id: String,
    pub user_id: String,
    /// An `AuthProvider` string.
    pub provider: String,
    pub provider_user_id: String,
    pub email: Option<String>,
    pub email_verified: bool,
    pub refresh_token_enc: Option<String>,
    pub client_id: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// The `users.email` of a member who signed up with a phone number (Go `PhoneUserEmail`, ACC-152).
pub fn phone_user_email(user_id: &str) -> String {
    format!("phone-{user_id}{PHONE_EMAIL_SUFFIX}")
}

/// The ban-list form of an address (Go `CanonicalEmail`, ACC-73): lower case, no `+tag`, Gmail
/// dots dropped.
pub fn canonical_email(raw: &str) -> String {
    let lower = raw.trim().to_lowercase();
    let (local, domain) = lower.split_once('@').unwrap_or((lower.as_str(), ""));
    let mut name = local.split_once('+').map_or(local, |(n, _)| n).to_owned();
    let mut domain = domain.to_owned();
    if domain == "gmail.com" || domain == "googlemail.com" {
        domain = "gmail.com".to_owned();
        name = name.replace('.', "");
    }
    format!("{name}@{domain}")
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: assert_sign_in_allowed refuses banned, suspended (with until), deleted (with purgeAt) like Go"]
    fn sign_in_rules() {}

    #[test]
    #[ignore = "test ticket: unit: to_auth_user hides an @phone.invalid email"]
    fn auth_user_email() {}

    #[test]
    #[ignore = "test ticket: unit: canonical_email lowercases, drops +tag and Gmail dots, maps googlemail.com"]
    fn canonical_email_rules() {}
}
