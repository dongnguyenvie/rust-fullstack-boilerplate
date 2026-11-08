//! `adminModerateUser` (MOD-16..22): the decision of [`UseCases::act`] on a member.

use rb_kernel_core::AppError;
use rb_kernel_core::enums::ModerationActionType;

use super::{ActInput, Meta, UseCases};
use crate::domain::Action;

/// What a staff decision on a member carries.
#[derive(Debug, Clone)]
pub struct ModerateUserInput {
    pub kind: ModerationActionType,
    pub reason: String,
    pub note: String,
    pub days: Option<i64>,
}

impl UseCases {
    /// Takes the decision as staff account `actor_id`.
    pub async fn admin_moderate_user(
        &self,
        actor_id: &str,
        user_id: &str,
        input: ModerateUserInput,
        meta: &Meta,
    ) -> Result<Action, AppError> {
        self.act(
            ActInput {
                user_id: user_id.to_owned(),
                kind: input.kind,
                reason: input.reason,
                note: input.note,
                days: input.days,
                actor_id: Some(actor_id.to_owned()),
                report_id: None,
            },
            meta,
        )
        .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: warn/suspend/ban/restore transitions, ban entries, NOTE_REQUIRED, INVALID_DURATION, INVALID_TARGET, 404"]
    fn admin_moderate_user_rules() {}
}
