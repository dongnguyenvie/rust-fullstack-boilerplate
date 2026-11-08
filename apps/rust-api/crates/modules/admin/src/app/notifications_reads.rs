//! The staff-account reads of the notifications module (Go `biz/notifications_reads.go`, MKT-13).
//! RB-5.5 adapts the provider.

use std::sync::Arc;

use rb_kernel_core::AppError;

use super::UseCases;

/// The provider other modules adapt (ENG-583): the staff-account reads of notifications.
pub struct NotificationsReadsProvider {
    cases: Arc<UseCases>,
}

impl NotificationsReadsProvider {
    pub fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }
}

impl NotificationsReadsProvider {
    /// The address of the staff account, `None` when there is none.
    pub async fn admin_email(&self, admin_id: &str) -> Result<Option<String>, AppError> {
        let a = self
            .cases
            .repo
            .account(self.cases.db.conn(), admin_id)
            .await?;
        Ok(a.map(|a| a.email))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered where the notifications adapter is tested (RB-5 tests); account lookup by id is covered by staff_accounts_repo: unit: admin_email returns the account email, None for an unknown or malformed id"]
    fn admin_email_rules() {}
}
