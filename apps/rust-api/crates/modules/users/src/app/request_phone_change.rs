use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;

use super::UseCases;
use super::contact_change::{ContactChangeRequest, PendingChange, chosen_locale, phone_change_key};
use crate::domain::CONTACT_CHANGE_TTL;

impl UseCases {
    /// Sends a code to the new number: links the first phone or changes it (ACC-157, ACC-158
    /// step 1).
    pub async fn request_phone_change(
        &self,
        user_id: &str,
        raw_phone: &str,
        country: &str,
        locale: Option<Locale>,
        ip: &str,
    ) -> Result<ContactChangeRequest, AppError> {
        let m = self.own_row(user_id).await?;
        let accounts = &self.consumers.accounts;
        let phone = accounts.parse_phone(raw_phone, country)?;
        self.assert_phone_available(user_id, &phone.e164).await?;
        let c = accounts
            .request_phone_otp(&phone, chosen_locale(locale, &m.locale), ip)
            .await?;
        self.set_pending_change(
            &phone_change_key(user_id),
            &PendingChange {
                challenge_id: c.challenge_id,
                value: phone.e164,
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
    #[ignore = "test ticket: unit: request_phone_change parses the number with the country, answers IDENTITY_IN_USE / ACCOUNT_BANNED, stores the pending change for 10 minutes"]
    fn request_phone_change_rules() {}
}
