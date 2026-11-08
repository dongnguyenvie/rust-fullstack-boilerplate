//! Job names of the chats module and their payloads (ENG-483). The retention job keeps the Go name
//! `housekeeping.chats-retention` (RB-7 Design), not `chats.*`.

/// `housekeeping.chats-retention`: CHA-27 then CHA-93, scheduled daily at 03:00 UTC, no payload.
pub const CHATS_RETENTION: &str = "housekeeping.chats-retention";
/// The schedule id of [`CHATS_RETENTION`] (Go `RetentionScheduleID`).
pub const CHATS_RETENTION_SCHEDULE_ID: &str = "chats-retention";
