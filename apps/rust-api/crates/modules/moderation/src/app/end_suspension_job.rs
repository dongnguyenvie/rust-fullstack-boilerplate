//! `end-suspension` (Go `biz/end_suspension.go`, MOD-19): a suspension that reached its end
//! lifts. The job is enqueued with the suspension (delayed to its end, id `suspension-end:<actionId>`)
//! and `sweep-suspension` catches the ones it missed.

use rb_infra_queue::{JobError, JobResult};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::MemberStatus;
use serde_json::json;

use super::audit::{ENTITY_USER, Entry};
use super::{Meta, UseCases};
use crate::domain::Transition;
use crate::domain::jobs::EndSuspensionPayload;

impl UseCases {
    /// The run of `end-suspension`. Idempotent: delivery is at least once (ENG-485).
    pub async fn run_end_suspension(&self, payload: EndSuspensionPayload) -> JobResult {
        self.end_suspension(&payload.user_id, Some(&payload.action_id))
            .await
            .map_err(|e| JobError::retry(e.to_string()))
    }

    /// Lifts the suspension of the member when it ended; nothing otherwise. With an `action_id`,
    /// only when it is still the member's latest suspension.
    pub async fn end_suspension(
        &self,
        user_id: &str,
        action_id: Option<&str>,
    ) -> Result<(), AppError> {
        let now = self.clock.now();
        let Some(state) = self
            .consumers
            .accounts
            .state(self.db.conn(), user_id)
            .await?
        else {
            return Ok(());
        };
        let ended = state.suspended_until.is_some_and(|u| u <= now);
        if state.status != MemberStatus::Suspended.as_str() || !ended {
            return Ok(());
        }
        let latest = self.repo.latest_suspend_id(self.db.conn(), user_id).await?;
        if let Some(id) = action_id.filter(|a| !a.is_empty())
            && latest.as_deref() != Some(id)
        {
            return Ok(());
        }
        let mut tx = self.db.begin().await?;
        let done = async {
            self.consumers
                .accounts
                .set_status(
                    &mut tx,
                    user_id,
                    &Transition {
                        status: MemberStatus::Active.as_str().to_owned(),
                        suspended_until: None,
                    },
                )
                .await?;
            self.record(
                &mut tx,
                &Meta::default(),
                Entry {
                    actor_id: None,
                    action: "user.restore",
                    entity: ENTITY_USER,
                    entity_id: user_id.to_owned(),
                    target_user_id: Some(user_id),
                    before: Some(json!({
                        "status": MemberStatus::Suspended.as_str(),
                        "suspendedUntil": state.suspended_until,
                    })),
                    after: Some(json!({
                        "status": MemberStatus::Active.as_str(),
                        "suspendedUntil": null,
                        "reason": "suspension_expired",
                        "actionId": latest,
                    })),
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
    #[ignore = "test ticket: unit: end_suspension lifts only an ended suspension of the matching action and is idempotent"]
    fn end_suspension_job() {}
}
