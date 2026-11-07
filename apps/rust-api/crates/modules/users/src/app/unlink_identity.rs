use rb_kernel_core::AppError;
use rb_kernel_core::enums::AuthProvider;
use rb_mod_auth_port::UserIdentity;

use super::UseCases;
use crate::domain::{contact_email_of, last_identity, not_found, phone_user_email};

impl UseCases {
    /// Removes a sign-in method (ACC-22), keeps `users.email` and `users.phone` in line (ACC-23,
    /// ACC-152) under the member's identities lock; an unlinked Apple identity gives its grant
    /// back to Apple too (ACC-63). `LAST_IDENTITY` when it is the only one, `NOT_FOUND` when it is
    /// not the member's.
    pub async fn unlink_identity(&self, user_id: &str, identity_id: &str) -> Result<(), AppError> {
        let mut tx = self.db.begin().await?;
        let removed = match self.unlink_in(&mut tx, user_id, identity_id).await {
            Ok(r) => r,
            Err(e) => {
                let _ = tx.rollback().await;
                return Err(e);
            }
        };
        tx.commit().await?;
        if let (Some(enc), Some(client)) = (&removed.refresh_token_enc, &removed.client_id) {
            self.schedule_apple_revoke(enc, client).await;
        }
        Ok(())
    }

    async fn unlink_in(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        user_id: &str,
        identity_id: &str,
    ) -> Result<UserIdentity, AppError> {
        let accounts = &self.consumers.accounts;
        accounts.lock_identities(tx.conn(), user_id).await?;
        let identities = accounts.identities(tx.conn(), user_id).await?;
        let Some(idx) = identities.iter().rposition(|i| i.id == identity_id) else {
            return Err(not_found());
        };
        if identities.len() <= 1 {
            return Err(last_identity());
        }
        let removed = identities[idx].clone();
        accounts.delete_identity(tx.conn(), &removed.id).await?;
        let rest: Vec<UserIdentity> = identities
            .into_iter()
            .enumerate()
            .filter_map(|(i, v)| (i != idx).then_some(v))
            .collect();
        let is_phone = removed.provider == AuthProvider::Phone.as_str();
        let email = contact_email_of(&rest);
        // No email left (only a phone remains): the placeholder (ACC-152).
        let set_email = if !email.is_empty() {
            Some(email)
        } else if !is_phone {
            Some(phone_user_email(user_id))
        } else {
            None
        };
        self.repo
            .set_contact_after_unlink(
                tx.conn(),
                user_id,
                set_email.as_deref(),
                is_phone,
                self.clock.now(),
            )
            .await?;
        Ok(removed)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: unlink_identity answers LAST_IDENTITY for the only identity, NOT_FOUND for another member's, sets users.email to the next contact address or the phone placeholder, clears users.phone for a PHONE identity and enqueues users.revoke-apple-grant for an Apple grant"]
    fn unlink_identity_rules() {}
}
