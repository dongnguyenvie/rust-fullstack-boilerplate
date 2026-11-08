//! Store notifications are claimed once (SUB-13, Go `biz/store_notifications.go`), and bound to
//! a member by the account token set at purchase (SUB-9).

use rb_kernel_core::{AppError, ids};
use rb_kernel_db::ConstraintKind;

use super::UseCases;
use crate::domain::StoreNotification;

impl UseCases {
    /// Records `n` unless it was processed already. An unprocessed earlier delivery is reused
    /// (`n.id` takes its id), so a failed run is retried; a concurrent claim loses.
    pub(crate) async fn claim_notification(
        &self,
        n: &mut StoreNotification,
    ) -> Result<bool, AppError> {
        let existing = self
            .repo
            .notification(self.db.conn(), &n.store, &n.notification_id)
            .await?;
        if let Some(e) = existing {
            if e.processed_at.is_some() {
                return Ok(false);
            }
            n.id = e.id;
            return Ok(true);
        }
        match self.repo.create_notification(self.db.conn(), n).await {
            Ok(()) => Ok(true),
            Err(e) if e.constraint_kind() == Some(ConstraintKind::Unique) => Ok(false),
            Err(e) => Err(e.into()),
        }
    }

    /// The member an account token names, empty when it is not a member id.
    pub(crate) async fn user_from_account_token(&self, token: &str) -> Result<String, AppError> {
        if !ids::valid(token) {
            return Ok(String::new());
        }
        let id = token.to_lowercase();
        if self.consumers.accounts.exists(&id).await? {
            Ok(id)
        } else {
            Ok(String::new())
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: claim_notification: a processed notification is not claimed, an unprocessed one reuses its id, a concurrent insert loses"]
    fn claim_notification_cases() {}

    #[test]
    #[ignore = "test ticket: user_from_account_token: a non-uuid or unknown member is empty, a known member is lowercased"]
    fn account_token_cases() {}
}
