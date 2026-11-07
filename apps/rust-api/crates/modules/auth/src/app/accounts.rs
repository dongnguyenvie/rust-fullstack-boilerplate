//! The provider the users module consumes (Go `port.Accounts`): start a session, revoke every
//! session, the consent check, the restore token and the codes of the contact change flows
//! (RB-3.6 and RB-3.7 adapt it).

use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;
use rb_mod_auth_port::{AuthPayload, ClientMeta, DeviceInput, OtpChallenge, ParsedPhone};

use super::UseCases;
use crate::domain::{
    RESTORE_TOKEN_TTL, new_opaque_token, restore_burn_key, restore_key, session_revoked,
    to_auth_user,
};

/// Sessions and consent for the users module.
pub struct AccountsProvider {
    pub(super) cases: Arc<UseCases>,
}

impl AccountsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// Whether the member holds the current Terms and Privacy.
    pub async fn has_current_consent(&self, user_id: &str) -> Result<bool, AppError> {
        self.cases.consents.has(user_id).await
    }

    /// Opens a session for a member (restore after deletion, ACC-62; Go `StartSession`).
    pub async fn start_session(
        &self,
        user_id: &str,
        device: &DeviceInput,
        meta: &ClientMeta,
    ) -> Result<AuthPayload, AppError> {
        let c = &self.cases;
        let Some(member) = c.members.find(c.db.conn(), user_id).await? else {
            return Err(session_revoked());
        };
        let mut tx = c.db.begin().await?;
        let issued = c.create_session(&mut tx, user_id, device, meta).await?;
        tx.commit().await?;
        let has = c.consents.has(user_id).await?;
        Ok(AuthPayload {
            access_token: issued.access.value,
            refresh_token: issued.refresh_token,
            access_token_expires_at: issued.access.expires_at,
            user: to_auth_user(&member),
            is_new_user: false,
            needs_consent: !has,
        })
    }

    /// Ends every session of the member and drops the cached checks (ACC-39).
    pub async fn revoke_all_sessions(&self, user_id: &str) -> Result<(), AppError> {
        self.cases.revoke_all_sessions(user_id).await
    }

    /// Issues a single-use restore token for the member, valid [`RESTORE_TOKEN_TTL`] (Go
    /// `issueRestoreToken`, ACC-62); the sign-in refusals of RB-3.4 hand it out.
    pub async fn issue_restore_token(&self, user_id: &str) -> Result<String, AppError> {
        let token = new_opaque_token();
        self.cases
            .cache
            .set(&restore_key(&token), user_id.as_bytes(), RESTORE_TOKEN_TTL)
            .await
            .map_err(AppError::internal)?;
        Ok(token)
    }

    /// The member id of a restore token, burning it; `None` when unknown, expired or used (Go
    /// `RedeemRestoreToken`).
    pub async fn redeem_restore_token(&self, token: &str) -> Result<Option<String>, AppError> {
        let cache = &self.cases.cache;
        let Some(raw) = cache
            .get(&restore_key(token))
            .await
            .map_err(AppError::internal)?
        else {
            return Ok(None);
        };
        let n = cache
            .incr(&restore_burn_key(token), RESTORE_TOKEN_TTL)
            .await
            .map_err(AppError::internal)?;
        if n != 1 {
            return Ok(None);
        }
        cache
            .delete(&[restore_key(token).as_str()])
            .await
            .map_err(AppError::internal)?;
        Ok(Some(String::from_utf8_lossy(&raw).into_owned()))
    }

    /// Mails a code to an address (Go `RequestEmailOtp`; the email change flow, ACC-155).
    pub async fn request_email_otp(
        &self,
        email: &str,
        locale: Locale,
        ip: &str,
    ) -> Result<OtpChallenge, AppError> {
        self.cases.request_email_otp(email, locale, ip).await
    }

    /// The verified email of an email challenge, burning it (Go `VerifyOtp.Email`).
    pub async fn verify_email_otp(
        &self,
        challenge_id: &str,
        code: &str,
    ) -> Result<String, AppError> {
        self.cases.verify_email_code(challenge_id, code).await
    }

    /// Parses a typed number (Go `ParsePhone`, ACC-150, ACC-151).
    pub fn parse_phone(&self, raw: &str, country: &str) -> Result<ParsedPhone, AppError> {
        self.cases.parse_phone(raw, country)
    }

    /// Texts a code to a parsed number (Go `RequestPhoneOtp`; the phone change flow, ACC-157).
    pub async fn request_phone_otp(
        &self,
        phone: &ParsedPhone,
        locale: Locale,
        ip: &str,
    ) -> Result<OtpChallenge, AppError> {
        self.cases.request_phone_otp(phone, locale, ip).await
    }

    /// The verified E.164 number of a phone challenge, burning it (Go `VerifyOtp.Phone`).
    pub async fn verify_phone_otp(
        &self,
        challenge_id: &str,
        code: &str,
    ) -> Result<String, AppError> {
        self.cases.verify_phone_code(challenge_id, code).await
    }

    /// Texts the old number that the account moved (Go `SendPhoneChangedNotice`, ACC-158); best
    /// effort.
    pub async fn send_phone_changed_notice(
        &self,
        previous_e164: &str,
        new_e164: &str,
        locale: Locale,
    ) {
        self.cases
            .send_phone_changed_notice(previous_e164, new_e164, locale)
            .await;
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: redeem_restore_token answers the member once, then None"]
    fn restore_token_once() {}

    #[test]
    #[ignore = "test ticket: integration: start_session answers SESSION_REVOKED for an unknown member and a payload with needsConsent"]
    fn start_session_rules() {}
}
