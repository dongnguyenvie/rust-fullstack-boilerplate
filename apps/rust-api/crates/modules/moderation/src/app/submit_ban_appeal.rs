//! `submitBanAppeal` (Go `biz/submit_appeal.go`, MOD-82): files an appeal with the token of a
//! refused sign-in, without a session. 5 per IP per hour.

use chrono::{DateTime, Utc};
use rb_infra_ratelimit::Rule;
use rb_kernel_core::{AppError, codes, ids};

use super::UseCases;
use super::appeal_tokens::{redeem_token, still_applies, unappealable};
use crate::domain::{
    APPEAL_MESSAGE_MAX, APPEAL_MESSAGE_MIN, APPEAL_RATE_MAX, APPEAL_RATE_WINDOW, Action, Appeal,
};

/// The member's receipt.
#[derive(Debug, Clone, PartialEq)]
pub struct SubmittedAppeal {
    pub id: String,
    pub status: String,
    pub sanction_type: String,
    pub created_at: DateTime<Utc>,
}

impl UseCases {
    /// Files the appeal; `ip` is the client address (empty when unknown).
    pub async fn submit_ban_appeal(
        &self,
        ip: &str,
        token: &str,
        message: &str,
        locale: Option<&str>,
    ) -> Result<SubmittedAppeal, AppError> {
        let rule = Rule {
            limit: APPEAL_RATE_MAX,
            window: APPEAL_RATE_WINDOW,
        };
        let res = self
            .limiter
            .allow(&format!("appeal:{ip}"), rule)
            .await
            .map_err(AppError::internal)?;
        if !res.allowed {
            return Err(AppError::rate_limited());
        }
        let message = message.trim();
        let n = message.chars().count();
        if !(APPEAL_MESSAGE_MIN..=APPEAL_MESSAGE_MAX).contains(&n) {
            return Err(AppError::bad_request(
                codes::MESSAGE_LENGTH,
                "the message must be 20 to 2000 characters",
            ));
        }
        let action = self.eligible(token.trim()).await?;
        let now = self.clock.now();
        let a = Appeal {
            id: ids::new_string(),
            user_id: action.user_id.clone(),
            action_id: action.id.clone(),
            sanction_type: action.r#type.clone(),
            message: message.to_owned(),
            locale: if locale == Some("vi") { "vi" } else { "en" }.to_owned(),
            status: "PENDING".to_owned(),
            note: None,
            decided_by_id: None,
            decided_at: None,
            ip: (!ip.is_empty()).then(|| ip.to_owned()),
            created_at: now,
            updated_at: now,
        };
        if !self.repo.create_appeal(self.db.conn(), &a).await? {
            return Err(AppError::conflict(codes::ALREADY_APPEALED, ""));
        }
        tracing::info!(appeal_id = %a.id, user_id = %a.user_id, action_id = %a.action_id, "moderation: appeal submitted");
        Ok(SubmittedAppeal {
            id: a.id,
            status: a.status,
            sanction_type: action.r#type,
            created_at: a.created_at,
        })
    }

    /// Burns the token and returns its sanction while it can still be appealed.
    async fn eligible(&self, token: &str) -> Result<Action, AppError> {
        let invalid = || AppError::bad_request(codes::APPEAL_TOKEN_INVALID, "");
        let claim = redeem_token(self.cache.as_ref(), token)
            .await?
            .ok_or_else(invalid)?;
        let action = self
            .repo
            .action_by_id(self.db.conn(), &claim.action_id)
            .await?
            .filter(|a| a.user_id == claim.user_id)
            .ok_or_else(invalid)?;
        if self
            .repo
            .appeal_by_action(self.db.conn(), &action.id)
            .await?
            .is_some()
        {
            return Err(AppError::conflict(codes::ALREADY_APPEALED, ""));
        }
        let states = self
            .consumers
            .accounts
            .states(std::slice::from_ref(&action.user_id))
            .await?;
        let applies = still_applies(
            states.get(&action.user_id),
            self.clock.now(),
            &action.r#type,
        );
        if !applies || unappealable(&action) {
            return Err(AppError::bad_request(codes::NOT_ELIGIBLE, ""));
        }
        Ok(action)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: submit_ban_appeal MESSAGE_LENGTH, APPEAL_TOKEN_INVALID, NOT_ELIGIBLE, ALREADY_APPEALED, 5 per IP per hour"]
    fn submit_ban_appeal_rules() {}
}
