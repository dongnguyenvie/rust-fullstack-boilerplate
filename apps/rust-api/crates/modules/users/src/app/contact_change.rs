//! The shared step of the four email / phone change use cases (Go `biz/contact_change.go`): the
//! pending change kept in the cache for [`CONTACT_CHANGE_TTL`] and the availability checks.

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;
use rb_kernel_db::{ConstraintKind, DbError};
use rb_mod_auth_port::BanListQuery;
use serde::{Deserialize, Serialize};

use super::UseCases;
use crate::domain::{account_banned, canonical_email, identity_in_use};

/// A pending change of email or phone.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ContactChangeRequest {
    pub resend_available_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// What the cache keeps between the request and the confirmation: the same JSON as Go, so either
/// API confirms a change the other requested.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct PendingChange {
    pub challenge_id: String,
    pub value: String,
}

pub(super) fn email_change_key(user_id: &str) -> String {
    format!("email-change:{user_id}")
}

pub(super) fn phone_change_key(user_id: &str) -> String {
    format!("phone-change:{user_id}")
}

/// The requested locale, else the member's own, as one of the two supported.
pub(super) fn chosen_locale(requested: Option<Locale>, own: &str) -> Locale {
    requested.unwrap_or_else(|| locale_of(own))
}

pub(super) fn locale_of(s: &str) -> Locale {
    if s == Locale::Vi.as_str() {
        Locale::Vi
    } else {
        Locale::En
    }
}

/// A unique violation of the users row is `IDENTITY_IN_USE` (Go `ErrConflict`).
pub(super) fn unique_to_in_use(e: DbError) -> AppError {
    if e.constraint_kind() == Some(ConstraintKind::Unique) {
        identity_in_use()
    } else {
        e.into()
    }
}

impl UseCases {
    pub(super) async fn pending_change(
        &self,
        key: &str,
    ) -> Result<Option<PendingChange>, AppError> {
        let raw = self.cache.get(key).await.map_err(AppError::internal)?;
        Ok(raw.and_then(|b| serde_json::from_slice(&b).ok()))
    }

    pub(super) async fn set_pending_change(
        &self,
        key: &str,
        p: &PendingChange,
    ) -> Result<(), AppError> {
        let bytes = serde_json::to_vec(p).map_err(AppError::internal)?;
        self.cache
            .set(key, &bytes, crate::domain::CONTACT_CHANGE_TTL)
            .await
            .map_err(AppError::internal)
    }

    /// The address must not belong to another member or be banned (ACC-47, ACC-72).
    pub(super) async fn assert_email_available(
        &self,
        user_id: &str,
        email: &str,
    ) -> Result<(), AppError> {
        let accounts = &self.consumers.accounts;
        let q = BanListQuery {
            email: canonical_email(email),
            ..Default::default()
        };
        if accounts.is_banned(&q).await? {
            return Err(account_banned());
        }
        if accounts.email_taken(self.db.conn(), user_id, email).await?
            || self
                .repo
                .email_taken(self.db.conn(), user_id, email)
                .await?
        {
            return Err(identity_in_use());
        }
        Ok(())
    }

    /// The number must not be banned or belong to another member (ACC-156, ACC-157).
    pub(super) async fn assert_phone_available(
        &self,
        user_id: &str,
        phone: &str,
    ) -> Result<(), AppError> {
        let accounts = &self.consumers.accounts;
        let q = BanListQuery {
            phone: phone.to_owned(),
            ..Default::default()
        };
        if accounts.is_banned(&q).await? {
            return Err(account_banned());
        }
        if accounts.phone_taken(self.db.conn(), user_id, phone).await? {
            return Err(identity_in_use());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: assert_email_available refuses a banned canonical address with ACCOUNT_BANNED and a taken one (users row or identity of another member) with IDENTITY_IN_USE"]
    fn email_available() {}

    #[test]
    #[ignore = "test ticket: unit: assert_phone_available refuses a banned number with ACCOUNT_BANNED and another member's PHONE identity with IDENTITY_IN_USE"]
    fn phone_available() {}
}
