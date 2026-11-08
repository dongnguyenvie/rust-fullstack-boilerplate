//! `adminRemoveBanEntry` (Go `biz/ban_list.go`, MOD-22): unlists a value.

use rb_kernel_core::{AppError, codes, ids};
use serde_json::json;

use super::audit::{ENTITY_BAN_ENTRY, Entry};
use super::{Meta, UseCases};
use crate::domain::ban;
use crate::domain::note_ok;

impl UseCases {
    /// Deletes the entry; 404 when it does not exist.
    pub async fn admin_remove_ban_entry(
        &self,
        actor_id: &str,
        id: &str,
        note: &str,
        meta: &Meta,
    ) -> Result<(), AppError> {
        if !note_ok(note) {
            return Err(AppError::bad_request(codes::NOTE_REQUIRED, ""));
        }
        if !ids::valid(id) {
            return Err(AppError::not_found("ban entry"));
        }
        let entry = self
            .repo
            .ban_entry_by_id(self.db.conn(), id)
            .await?
            .ok_or_else(|| AppError::not_found("ban entry"))?;
        let mut tx = self.db.begin().await?;
        let done = async {
            self.repo.delete_ban_entry(tx.conn(), id).await?;
            self.record(
                &mut tx,
                meta,
                Entry {
                    actor_id: Some(actor_id),
                    action: "ban_list.remove",
                    entity: ENTITY_BAN_ENTRY,
                    entity_id: id.to_owned(),
                    target_user_id: None,
                    before: Some(json!({
                        "kind": entry.kind,
                        "hashPrefix": ban::prefix(&entry.value_hash),
                        "reason": entry.reason,
                        "userId": entry.user_id,
                        "actionId": entry.action_id,
                    })),
                    after: Some(json!({ "note": note.trim() })),
                },
            )
            .await
        }
        .await;
        match done {
            Ok(()) => Ok(tx.commit().await?),
            Err(e) => {
                let _ = tx.rollback().await;
                Err(e)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: NOTE_REQUIRED, 404, deletes the entry and audits ban_list.remove"]
    fn admin_remove_ban_entry_rules() {}
}
