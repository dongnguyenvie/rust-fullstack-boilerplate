//! Entities and rules of the moderation module, no IO (Go `module/moderation/model`).

pub mod ban;
pub mod jobs;

use std::time::Duration;

use chrono::{DateTime, Utc};

/// The job lane of the module.
pub const LANE: &str = "moderation";

/// Shortest note a staff decision carries (MOD-17).
pub const NOTE_MIN: usize = 10;
/// Longest suspension a moderator can set, in days (MOD-16).
pub const SUSPEND_DAYS_MAX: i64 = 90;
/// The most expired suspensions one sweep ends.
pub const SWEEP_LIMIT: i64 = 500;
/// The most actions the member history returns.
pub const ACTIONS_SHOWN: i64 = 100;
/// The reason of a ban an appeal cannot reach (MOD-22).
pub const UNAPPEALABLE_REASON: &str = "underage";

/// A moderation action (Go `model.Action`).
#[derive(Debug, Clone, PartialEq)]
pub struct Action {
    pub id: String,
    pub user_id: String,
    pub r#type: String,
    pub reason: String,
    pub note: String,
    pub expires_at: Option<DateTime<Utc>>,
    pub actor_id: Option<String>,
    pub report_id: Option<String>,
    pub acknowledged_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

/// A banned identity value, stored as its keyed hash (Go `model.BanEntry`).
#[derive(Debug, Clone, PartialEq)]
pub struct BanEntry {
    pub id: String,
    pub kind: String,
    pub value_hash: String,
    pub reason: String,
    pub note: Option<String>,
    pub user_id: Option<String>,
    pub action_id: Option<String>,
    pub actor_id: Option<String>,
    pub created_at: DateTime<Utc>,
}

/// The state of a member as an action reads it.
#[derive(Debug, Clone, PartialEq)]
pub struct MemberState {
    pub status: String,
    pub suspended_until: Option<DateTime<Utc>>,
    pub onboarding_completed: bool,
}

/// A transition an action applies to the member.
#[derive(Debug, Clone, PartialEq)]
pub struct Transition {
    pub status: String,
    pub suspended_until: Option<DateTime<Utc>>,
}

/// An identity value of a member to ban: its kind (`EMAIL`, `PROVIDER_SUBJECT`, `PHONE`) and value.
#[derive(Debug, Clone, PartialEq)]
pub struct IdentityValue {
    pub kind: String,
    pub value: String,
}

/// Longest wait of the delayed `end-suspension` job.
pub fn until(now: DateTime<Utc>, at: DateTime<Utc>) -> Duration {
    (at - now).to_std().unwrap_or(Duration::ZERO)
}

/// Whether a note is long enough once trimmed (MOD-17).
pub fn note_ok(note: &str) -> bool {
    note.trim().chars().count() >= NOTE_MIN
}
