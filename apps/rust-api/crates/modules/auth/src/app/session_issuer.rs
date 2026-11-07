//! The session issuer (Go `biz/session_issuer.go`, ACC-30): a session row with a hashed opaque
//! refresh token, and an RS256 member access token with Go's claims (`sub`, `sid`, `aud` member,
//! `jti`, `iat`), lifetimes from `config.auth`.

use std::sync::Arc;

use rb_infra_cache::Cache;
use rb_infra_security::{AUDIENCE_MEMBER, Claims, Token};
use rb_kernel_core::{AppError, ids};
use rb_kernel_db::Tx;
use rb_mod_auth_port::{ClientMeta, DeviceInput};

use super::UseCases;
use crate::domain::{Session, hash_token, new_opaque_token, non_empty, session_cache_key};

/// A session just opened.
pub(crate) struct Issued {
    pub refresh_token: String,
    pub access: Token,
}

impl UseCases {
    /// Opens a session for `user_id` on `device`: the same device's earlier sessions are deleted
    /// and the oldest beyond `max_sessions` revoked, their cached checks dropped after commit.
    pub(crate) async fn create_session(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        device: &DeviceInput,
        meta: &ClientMeta,
    ) -> Result<Issued, AppError> {
        let now = self.clock.now();
        let refresh = new_opaque_token();
        let row = Session {
            id: ids::new_string(),
            user_id: user_id.to_owned(),
            device_id: device.device_id.clone(),
            device_name: device.device_name.clone(),
            platform: device.platform.clone(),
            app_version: device.app_version.clone(),
            refresh_token_hash: hash_token(&refresh),
            previous_refresh_token_hash: None,
            expires_at: now + self.settings.refresh_ttl,
            last_used_at: now,
            revoked_at: None,
            ip: non_empty(&meta.ip),
            user_agent: non_empty(&meta.user_agent),
            created_at: now,
            updated_at: now,
        };
        let max = usize::try_from(self.settings.max_sessions.max(1)).unwrap_or(usize::MAX);
        let dropped = self.repo.create_session(tx.conn(), &row, max).await?;
        forget_after_commit(tx, self.cache.clone(), dropped);
        let access = self.sign_access(user_id, &row.id)?;
        Ok(Issued {
            refresh_token: refresh,
            access,
        })
    }

    /// A member access token for the session.
    pub(crate) fn sign_access(&self, user_id: &str, session_id: &str) -> Result<Token, AppError> {
        let mut claims = Claims::new(user_id, session_id, AUDIENCE_MEMBER);
        claims.id = ids::new_string();
        claims.issued_at = Some(self.clock.now());
        let ttl =
            chrono::TimeDelta::from_std(self.settings.access_ttl).map_err(AppError::internal)?;
        self.tokens.issue(claims, ttl).map_err(AppError::internal)
    }

    /// Drops the cached checks of the sessions now (outside a transaction).
    pub(crate) async fn forget_now(&self, session_ids: Vec<String>) {
        forget(self.cache.as_ref(), session_ids).await;
    }
}

/// Drops the cached checks of the sessions once the transaction commits.
pub(crate) fn forget_after_commit(
    tx: &mut Tx<'_>,
    cache: Arc<dyn Cache>,
    session_ids: Vec<String>,
) {
    if session_ids.is_empty() {
        return;
    }
    tx.after_commit(async move { forget(cache.as_ref(), session_ids).await });
}

async fn forget(cache: &dyn Cache, session_ids: Vec<String>) {
    if session_ids.is_empty() {
        return;
    }
    let keys: Vec<String> = session_ids.iter().map(|id| session_cache_key(id)).collect();
    let refs: Vec<&str> = keys.iter().map(String::as_str).collect();
    if let Err(e) = cache.delete(&refs).await {
        tracing::warn!(error = %e, "auth: session cache not cleared");
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: sign_access issues sub, sid, aud member, jti and iat that the Go provider parses"]
    fn access_claims() {}

    #[test]
    #[ignore = "test ticket: integration: create_session drops the cached checks of replaced and revoked sessions after commit"]
    fn create_session_forgets() {}
}
