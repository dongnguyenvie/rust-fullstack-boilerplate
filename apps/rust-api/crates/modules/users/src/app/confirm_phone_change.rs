use rb_kernel_core::AppError;

use super::UseCases;
use super::contact_change::{locale_of, phone_change_key, unique_to_in_use};
use crate::domain::otp_expired;

impl UseCases {
    /// Adds or replaces the phone identity and returns the new E.164 number (ACC-157, ACC-158
    /// step 2); the old number gets a notice.
    pub async fn confirm_phone_change(
        &self,
        user_id: &str,
        code: &str,
    ) -> Result<String, AppError> {
        let key = phone_change_key(user_id);
        let Some(p) = self.pending_change(&key).await? else {
            return Err(otp_expired());
        };
        let accounts = &self.consumers.accounts;
        let phone = accounts.verify_phone_otp(&p.challenge_id, code).await?;
        self.assert_phone_available(user_id, &phone).await?;
        let mut tx = self.db.begin().await?;
        let (previous, locale) = match self.change_phone_in(&mut tx, user_id, &phone).await {
            Ok(r) => r,
            Err(e) => {
                let _ = tx.rollback().await;
                return Err(e);
            }
        };
        tx.commit().await?;
        if let Err(e) = self.cache.delete(&[key.as_str()]).await {
            tracing::warn!(error = %e, "users: pending phone change not cleared");
        }
        tracing::info!(user_id, "phone_changed");
        if !previous.is_empty() && previous != phone {
            // Not awaited, so a slow gateway never delays the change.
            let accounts = self.consumers.accounts.clone();
            let new = phone.clone();
            tokio::spawn(async move {
                accounts
                    .send_phone_changed_notice(&previous, &new, locale_of(&locale))
                    .await;
            });
        }
        Ok(phone)
    }

    async fn change_phone_in(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        user_id: &str,
        phone: &str,
    ) -> Result<(String, String), AppError> {
        let accounts = &self.consumers.accounts;
        accounts.lock_identities(tx.conn(), user_id).await?;
        let now = self.clock.now();
        let previous = accounts
            .set_phone_identity(tx.conn(), user_id, phone, now)
            .await?;
        self.repo
            .set_phone(tx.conn(), user_id, phone, now)
            .await
            .map_err(unique_to_in_use)?;
        let locale = self
            .repo
            .find_user(tx.conn(), user_id)
            .await?
            .map(|m| m.locale)
            .unwrap_or_default();
        Ok((previous, locale))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: confirm_phone_change answers OTP_EXPIRED without a pending change, upserts the PHONE identity and users.phone in one transaction, sends the phone-changed notice to the previous number without awaiting it"]
    fn confirm_phone_change_rules() {}
}
