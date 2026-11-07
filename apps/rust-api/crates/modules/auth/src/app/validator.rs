//! The member token check (Go `biz/validate_member_token.go`, ACC-36): the access token, then the
//! session row and the member status (cached for a minute), then the throttled last-active stamp.
//! Bound into `Guards` by `AuthModule::new`, so `MemberAuth` of every module runs it.

use std::sync::Arc;

use rb_infra_security::AUDIENCE_MEMBER;
use rb_kernel_core::AppError;
use rb_kernel_http::{MemberPrincipal, MemberValidator, ValidateFuture};
use serde::{Deserialize, Serialize};

use super::UseCases;
use crate::domain::{
    ACTIVE_CACHE_TTL, LAST_ACTIVE_THROTTLE, invalid_access_token, last_active_key, member_refused,
    session_cache_key, session_ended,
};

/// The cached result of a session check (Go `cachedSession`).
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CachedSession {
    user_id: String,
    status: String,
}

/// The [`MemberValidator`] of the auth module.
pub struct MemberTokenValidator {
    cases: Arc<UseCases>,
}

impl MemberTokenValidator {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }
}

impl MemberValidator for MemberTokenValidator {
    fn validate_member_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, MemberPrincipal> {
        Box::pin(self.cases.validate_member_token(token))
    }
}

impl UseCases {
    /// The signed-in member of an access token, or 401 `UNAUTHENTICATED`.
    pub async fn validate_member_token(&self, token: &str) -> Result<MemberPrincipal, AppError> {
        let claims = match self.tokens.parse(token, AUDIENCE_MEMBER) {
            Ok(c) if !c.subject.is_empty() && !c.session_id.is_empty() => c,
            _ => return Err(invalid_access_token()),
        };
        let key = session_cache_key(&claims.session_id);
        if let Ok(Some(raw)) = self.cache.get(&key).await
            && let Ok(c) = serde_json::from_slice::<CachedSession>(&raw)
            && c.user_id == claims.subject
        {
            if member_refused(&c.status) {
                return Err(session_ended());
            }
            self.touch_last_active(&c.user_id).await;
            return Ok(MemberPrincipal {
                user_id: c.user_id,
                session_id: claims.session_id,
                status: c.status,
            });
        }
        let now = self.clock.now();
        let session = self
            .repo
            .find_live_session(self.db.conn(), &claims.session_id, now)
            .await?;
        if session.is_none_or(|s| s.user_id != claims.subject) {
            return Err(session_ended());
        }
        let member = match self.members.find(self.db.conn(), &claims.subject).await? {
            Some(m) if !member_refused(&m.status) => m,
            _ => return Err(session_ended()),
        };
        let cached = CachedSession {
            user_id: member.id.clone(),
            status: member.status.clone(),
        };
        if let Ok(raw) = serde_json::to_vec(&cached)
            && let Err(e) = self.cache.set(&key, &raw, ACTIVE_CACHE_TTL).await
        {
            tracing::warn!(error = %e, "auth: session check not cached");
        }
        self.touch_last_active(&member.id).await;
        Ok(MemberPrincipal {
            user_id: member.id,
            session_id: claims.session_id,
            status: member.status,
        })
    }

    /// Stamps `last_active_at` once per [`LAST_ACTIVE_THROTTLE`]: the cache claims the window, the
    /// users provider writes; a failed write releases the claim.
    async fn touch_last_active(&self, user_id: &str) {
        let key = last_active_key(user_id);
        match self.cache.incr(&key, LAST_ACTIVE_THROTTLE).await {
            Ok(1) => {}
            // Claimed already in this window, or the cache is down: skip the stamp.
            _ => return,
        }
        if let Err(e) = self
            .members
            .touch_last_active(self.db.conn(), user_id, LAST_ACTIVE_THROTTLE)
            .await
        {
            tracing::warn!(user_id, error = %e, "auth: last active not stored");
            if let Err(e) = self.cache.delete(&[key.as_str()]).await {
                tracing::warn!(user_id, error = %e, "auth: last active claim not released");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: a token minted by the Go issuer validates; a bad token, empty sub or sid is UNAUTHENTICATED"]
    fn token_rules() {}

    #[test]
    #[ignore = "test ticket: unit: a revoked or foreign session and a suspended, banned or deleted member end the session"]
    fn session_rules() {}

    #[test]
    #[ignore = "test ticket: unit: last active is stamped once per window and the claim is released when the write fails"]
    fn last_active_throttle() {}
}
