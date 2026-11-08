//! `adminDismissFlag` (Go `biz/dismiss_flag.go`, MOD-39, SAF-22): closes one open flag; dismissing
//! AUTO_HIDDEN also lifts the hide.

use rb_kernel_core::{AppError, codes};
use serde_json::json;

use super::audit::Entry;
use super::reports::{AUDIT_FLAG_DISMISS, ENTITY_USER_FLAG};
use super::{FlagItem, Meta, UseCases};

impl UseCases {
    /// Dismisses the flag and returns it as the queue shows it.
    pub async fn admin_dismiss_flag(
        &self,
        actor_id: &str,
        id: &str,
        meta: &Meta,
    ) -> Result<FlagItem, AppError> {
        let flags = &self.consumers.flags;
        let f = flags
            .flag(self.db.conn(), id)
            .await?
            .ok_or_else(|| AppError::not_found(""))?;
        if f.resolved_at.is_some() {
            return Err(AppError::conflict(codes::ALREADY_RESOLVED, ""));
        }
        if f.r#type == "AUTO_HIDDEN" {
            self.lift_auto_hide(&f.user_id, "DISMISS").await;
        } else {
            flags
                .resolve_flag_by_id(self.db.conn(), &f.id, "DISMISS", self.clock.now())
                .await?;
        }
        let details = f.details.as_ref().map(|d| d.to_string());
        self.record_quietly(
            meta,
            Entry {
                actor_id: Some(actor_id),
                action: AUDIT_FLAG_DISMISS,
                entity: ENTITY_USER_FLAG,
                entity_id: f.id.clone(),
                target_user_id: Some(&f.user_id),
                before: Some(json!({ "type": f.r#type, "details": details })),
                after: Some(json!({ "resolution": "DISMISS" })),
            },
        )
        .await;
        let updated = flags
            .flag(self.db.conn(), id)
            .await?
            .ok_or_else(|| AppError::not_found(""))?;
        Ok(self.flag_items(&[updated]).await?.remove(0))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: dismiss closes the flag, AUTO_HIDDEN lifts the hide, 404, ALREADY_RESOLVED, flag.dismiss audit row"]
    fn admin_dismiss_flag_rules() {}
}
