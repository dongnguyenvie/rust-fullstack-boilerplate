//! `moderation.actionTaken` (ENG-37, MOD-19): a SUSPEND or a BAN ends the member's sockets; a WARN
//! or a RESTORE leaves them open.

use rb_infra_queue::{JobError, JobResult};
use rb_infra_realtime::close_code::SESSION_ENDED;
use rb_mod_moderation_port::ActionTaken;

use super::UseCases;
use crate::domain::SESSION_ENDED_REASON;

impl UseCases {
    /// Reacts to `actionTaken`. Idempotent: delivery is at least once, in no promised order (ENG-91).
    pub async fn on_action_taken(&self, event: ActionTaken) -> JobResult {
        if event.user_id.is_empty() || !matches!(event.r#type.as_str(), "SUSPEND" | "BAN") {
            return Ok(());
        }
        self.closer
            .close_user(&event.user_id, SESSION_ENDED, SESSION_ENDED_REASON)
            .await
            .map_err(|err| JobError::retry(err.to_string()))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: on_action_taken closes the sockets of a SUSPEND or BAN only and is idempotent"]
    fn on_action_taken_idempotent() {}
}
