//! Job names of the notifications module (`<module>.<job-kebab>`, ENG-102) and their payloads
//! (Go `model/jobs.go`; JSON shapes equal Go's so either API may run the job).

use rb_kernel_core::enums::NotificationType;
use serde::{Deserialize, Serialize};

/// `notifications.push`: one queued notification (5 attempts, 10 s backoff, Go `module.go`).
pub const PUSH: &str = "notifications.push";

/// `notifications.receipts`: the Expo tickets to check.
pub const RECEIPTS: &str = "notifications.receipts";

/// `notifications.purge-stale-tokens`: scheduled daily, no payload.
pub const PURGE_STALE_TOKENS: &str = "notifications.purge-stale-tokens";

/// The schedule of the daily purge and its spec (UTC), Go `ScheduleStalePurge`, `CronPurgeStale`.
pub const SCHEDULE_STALE_PURGE: &str = "notifications-purge-stale-tokens";
pub const CRON_PURGE_STALE: &str = "30 3 * * *";

/// Attempts and backoff of `notifications.push`.
pub const PUSH_ATTEMPTS: u32 = 5;
pub const PUSH_BACKOFF: std::time::Duration = std::time::Duration::from_secs(10);

/// The payload of `notifications.push` (Go `PushJob`). Whether it is still wanted is decided when
/// it runs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PushPayload {
    #[serde(rename = "type")]
    pub kind: NotificationType,
    pub recipient_id: String,
    pub actor_id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub conversation_id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub text: String,
}

/// The payload of `notifications.receipts` (Go `ReceiptsJob`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReceiptsPayload {
    pub tickets: Vec<TicketRef>,
}

/// One accepted push: the Expo ticket and the token it went to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TicketRef {
    pub id: String,
    pub token: String,
}
