use std::time::Duration;

use rb_infra_ratelimit::Rule;
use rb_infra_security::sha256_hex;
use rb_kernel_core::AppError;
use rb_mod_auth_port::{AuthPayload, ClientMeta};

use super::UseCases;
use crate::domain::{
    PUBLIC_RATE_WINDOW, PUBLIC_REFRESH_RATE_LIMIT, Session, assert_sign_in_allowed, hash_token,
    new_opaque_token, non_empty, session_revoked, to_auth_user,
};

impl UseCases {
    /// Counts a public `refreshSession` call of the client address (Go `RateRule`
    /// `member.refreshSession`, 100 per 10 minutes): the wait before the next allowed call when
    /// refused. A limiter error lets the call through (fail open).
    pub async fn refresh_retry_after(&self, ip: &str) -> Option<Duration> {
        let key = format!("rl:member.refreshSession:ip:{}", sha256_hex(ip.as_bytes()));
        let rule = Rule {
            limit: PUBLIC_REFRESH_RATE_LIMIT,
            window: PUBLIC_RATE_WINDOW,
        };
        match self.limiter.allow(&key, rule).await {
            Ok(o) if !o.allowed => Some(o.retry_after),
            Ok(_) => None,
            Err(e) => {
                tracing::warn!(error = %e, "auth: refresh rate limit skipped");
                None
            }
        }
    }

    /// Rotates the refresh token (Go `RefreshSession`, ACC-34): an earlier token of the session
    /// revokes it (reuse detection); a revoked or expired session, another device or a member who
    /// may not sign in is refused.
    pub async fn refresh_session(
        &self,
        refresh_token: &str,
        device_id: &str,
        meta: &ClientMeta,
    ) -> Result<AuthPayload, AppError> {
        let hash = hash_token(refresh_token);
        let Some(session) = self
            .repo
            .find_session_by_refresh_hash(self.db.conn(), &hash)
            .await?
        else {
            return Err(session_revoked());
        };
        let now = self.clock.now();
        if session.refresh_token_hash != hash {
            self.repo
                .revoke_session(self.db.conn(), &session.id, now)
                .await?;
            self.forget_now(vec![session.id]).await;
            return Err(session_revoked());
        }
        if session.revoked_at.is_some()
            || session.expires_at <= now
            || session.device_id != device_id
        {
            return Err(session_revoked());
        }
        let Some(member) = self.members.find(self.db.conn(), &session.user_id).await? else {
            return Err(session_revoked());
        };
        assert_sign_in_allowed(&member, now)?;
        let next = new_opaque_token();
        let rotated = Session {
            refresh_token_hash: hash_token(&next),
            expires_at: now + self.settings.refresh_ttl,
            last_used_at: now,
            ip: non_empty(&meta.ip),
            user_agent: non_empty(&meta.user_agent),
            updated_at: now,
            ..session
        };
        if !self
            .repo
            .rotate_session(self.db.conn(), &rotated, &hash)
            .await?
        {
            return Err(session_revoked());
        }
        let access = self.sign_access(&rotated.user_id, &rotated.id)?;
        let has = self.consents.has(&member.id).await?;
        Ok(AuthPayload {
            access_token: access.value,
            refresh_token: next,
            access_token_expires_at: access.expires_at,
            user: to_auth_user(&member),
            is_new_user: false,
            needs_consent: !has,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: refreshSession with a previous token revokes the session (reuse) and answers SESSION_REVOKED"]
    fn refresh_reuse() {}

    #[test]
    #[ignore = "test ticket: unit: refreshSession refuses a revoked, expired or other-device session and a banned member"]
    fn refresh_rules() {}
}
