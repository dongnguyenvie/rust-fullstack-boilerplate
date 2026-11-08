use rb_kernel_core::AppError;

use super::UseCases;
use super::shared::Audit;
use crate::domain::{ACTION_SIGN_OUT, Caller, StaffToken};

impl UseCases {
    /// Ends the current staff session (Go `SignOut.Run`).
    pub async fn admin_sign_out(&self, caller: &Caller, me: &StaffToken) -> Result<(), AppError> {
        self.repo
            .revoke_session(self.db.conn(), &me.session_id, self.clock.now())
            .await?;
        let _ = self
            .record_audit(
                caller,
                Audit {
                    action: ACTION_SIGN_OUT,
                    actor_id: Some(me.admin_id.clone()),
                    entity_id: Some(me.admin_id.clone()),
                    after_state: None,
                },
            )
            .await;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: adminSignOut revokes the current session only and audits admin.sign_out"]
    fn admin_sign_out_rules() {}
}
