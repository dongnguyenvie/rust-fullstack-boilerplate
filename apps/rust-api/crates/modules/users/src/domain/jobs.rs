//! Job names of the users module (`<module>.<job-kebab>`, ENG-102) and their payloads (ENG-483),
//! equal to Go `model/jobs.go` so a job enqueued by either API runs on either worker.

use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// `users.purge-account`: the delayed purge, 30 days after deletion (ACC-61).
pub const PURGE_ACCOUNT: &str = "users.purge-account";

/// The payload of `users.purge-account` (Go `purgeJob`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PurgeAccountPayload {
    pub user_id: String,
}

/// `users.purge-sweep`: scheduled (`0 * * * *`, UTC), no payload.
pub const PURGE_SWEEP: &str = "users.purge-sweep";

/// `users.revoke-apple-grant`: gives a "Sign in with Apple" grant back (ACC-63).
pub const REVOKE_APPLE_GRANT: &str = "users.revoke-apple-grant";

/// The payload of `users.revoke-apple-grant` (Go `appleRevokeJob`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RevokeAppleGrantPayload {
    pub refresh_token_enc: String,
    pub client_id: String,
}

/// Attempts of `users.purge-account` and `users.revoke-apple-grant` (Go `retryAttempts`).
pub const RETRY_ATTEMPTS: u32 = 10;

/// Backoff of the two retried jobs (Go `retryBackoff`).
pub const RETRY_BACKOFF: Duration = Duration::from_secs(60);

/// The id of the delayed purge of a deletion, so a restore can cancel it (Go `purgeJobID`).
pub fn purge_job_id(user_id: &str, at: DateTime<Utc>) -> String {
    format!("purge:{user_id}:{}", at.timestamp_millis())
}
