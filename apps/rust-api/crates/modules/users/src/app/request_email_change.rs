use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;
use rb_kernel_core::validate;

use super::UseCases;
use super::contact_change::{ContactChangeRequest, PendingChange, chosen_locale, email_change_key};
use crate::domain::{CONTACT_CHANGE_TTL, invalid_email};

impl UseCases {
    /// Sends a code to the new address (ACC-47 step 1; the OTP rules apply).
    pub async fn request_email_change(
        &self,
        user_id: &str,
        raw_email: &str,
        locale: Option<Locale>,
        ip: &str,
    ) -> Result<ContactChangeRequest, AppError> {
        let email = validate::normalize_email(raw_email);
        if !validate::email(&email) {
            return Err(invalid_email());
        }
        let m = self.own_row(user_id).await?;
        self.assert_email_available(user_id, &email).await?;
        let c = self
            .consumers
            .accounts
            .request_email_otp(&email, chosen_locale(locale, &m.locale), ip)
            .await?;
        self.set_pending_change(
            &email_change_key(user_id),
            &PendingChange {
                challenge_id: c.challenge_id,
                value: email,
            },
        )
        .await?;
        Ok(ContactChangeRequest {
            resend_available_at: c.resend_available_at,
            expires_at: self.clock.now()
                + chrono::TimeDelta::from_std(CONTACT_CHANGE_TTL).unwrap_or_default(),
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: request_email_change answers INVALID_EMAIL, IDENTITY_IN_USE, ACCOUNT_BANNED, stores the pending change {challengeId, value} for 10 minutes and answers resendAvailableAt and expiresAt"]
    fn request_email_change_rules() {}
}
