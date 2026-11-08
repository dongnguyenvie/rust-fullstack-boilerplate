//! `rb_mod_notifications` consumes the staff accounts of the admin module (ENG-583, Go
//! `adapters_notifications.go`): the address a campaign test send goes to (MKT-13).

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_admin::AdminModule;
use rb_mod_admin::app::NotificationsReadsProvider;
use rb_mod_notifications::Admins;

/// The admin reads as the notifications module's [`Admins`].
pub struct NotificationsAdmin {
    reads: Arc<NotificationsReadsProvider>,
}

impl NotificationsAdmin {
    /// Builds the provider on its own admin module: the constructor only wires structs.
    pub fn new(deps: &Deps) -> Self {
        let admin = AdminModule::new(deps, super::admin_users_consumers(deps));
        Self {
            reads: admin.notifications_reads(),
        }
    }
}

#[async_trait]
impl Admins for NotificationsAdmin {
    async fn admin_email(&self, admin_id: &str) -> Result<Option<String>, AppError> {
        self.reads.admin_email(admin_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered end to end by campaign_test_send_goes_to_the_admins_own_address in crates/app/tests/files_support_notifications_flows.rs (RB-5.7); needs the admin module wired on a database"]
    fn notifications_admin() {}
}
