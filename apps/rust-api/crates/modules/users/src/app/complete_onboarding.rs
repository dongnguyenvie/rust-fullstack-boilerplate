use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::OnboardingStep;
use rb_kernel_db::Tx;
use rb_mod_users_port::Onboarded;
use serde_json::json;

use super::{Me, UseCases};
use crate::domain::{onboarding_incomplete_consent, onboarding_incomplete_step, onboarding_status};

impl UseCases {
    /// ACC-182: the name saved plus the current consent make the member ACTIVE; the
    /// `users.onboarded` event is published in the same transaction (ENG-589).
    pub async fn complete_onboarding(&self, user_id: &str) -> Result<Me, AppError> {
        let member = self.own_row(user_id).await?;
        if member.onboarding_completed_at.is_some() {
            return self.me(user_id).await;
        }
        let status = onboarding_status(&member);
        if status.next_step != OnboardingStep::Done {
            return Err(onboarding_incomplete_step(status.next_step));
        }
        if !self.consumers.consent.has_current_consent(user_id).await? {
            return Err(onboarding_incomplete_consent());
        }
        // Read the clock once per run (ENG-598).
        let now = self.clock.now();
        // `in_tx` cannot borrow `self` in its closure, so the transaction is driven here: commit
        // on success, roll back on any error (the dropped `Tx` rolls back too).
        let mut tx = self.db.begin().await?;
        let done = match self.complete_in(&mut tx, user_id, now).await {
            Ok(done) => done,
            Err(err) => {
                let _ = tx.rollback().await;
                return Err(err);
            }
        };
        tx.commit().await?;
        if done {
            let seconds = (now - member.created_at).num_milliseconds() as f64 / 1000.0;
            let mut props = serde_json::Map::new();
            props.insert(
                "seconds_since_sign_up".into(),
                json!(seconds.round().max(0.0) as i64),
            );
            self.analytics
                .capture(user_id, "onboarding_completed", props);
        }
        self.me(user_id).await
    }
}

impl UseCases {
    /// The writes of the transaction: the row, then the event.
    async fn complete_in(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        now: DateTime<Utc>,
    ) -> Result<bool, AppError> {
        let done = self
            .repo
            .complete_onboarding(tx.conn(), user_id, now)
            .await?;
        if done {
            let event = Onboarded {
                user_id: user_id.to_owned(),
            };
            self.publish_onboarded(tx, &event).await?;
        }
        Ok(done)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: complete_onboarding refuses without a name (nextStep) or consent (consentRequired)"]
    fn complete_onboarding_refusals() {}

    #[test]
    #[ignore = "test ticket: repo: complete_onboarding sets ACTIVE once and writes one users.onboarded outbox row"]
    fn complete_onboarding_publishes() {}
}
