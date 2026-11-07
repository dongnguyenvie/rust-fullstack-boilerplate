//! Entities and rules of the users module (no IO).

mod errors;
mod first_name;
pub mod jobs;
mod user;

pub use errors::{
    account_banned, account_suspended, invalid_first_name, not_found,
    onboarding_incomplete_consent, onboarding_incomplete_step, restore_unavailable,
};
pub use first_name::clean_first_name;
pub use user::{OnboardingStatus, User, contact_email, onboarding_status};

/// The first name length limit, in characters after trimming (ACC-181).
pub const FIRST_NAME_MAX: usize = 30;

/// How long a deleted account can be restored before the purge removes it (ACC-61, Go
/// `DeletionGraceDays`).
pub const DELETION_GRACE_DAYS: i64 = 30;

/// The longest deletion reason, in characters (Go `maxLength:"500"`).
pub const DELETION_REASON_MAX: usize = 500;

/// The email of a purged tombstone (Go `PurgedEmail`).
pub fn purged_email(user_id: &str) -> String {
    format!("deleted+{user_id}@purged.invalid")
}

/// The most bytes of a user agent a session row keeps (Go `ClientMeta`).
pub const USER_AGENT_MAX: usize = 300;

/// The user agent as stored: at most [`USER_AGENT_MAX`] bytes, cut at a character boundary.
pub fn clip_user_agent(ua: &str) -> String {
    if ua.len() <= USER_AGENT_MAX {
        return ua.to_owned();
    }
    let mut end = USER_AGENT_MAX;
    while !ua.is_char_boundary(end) {
        end -= 1;
    }
    ua[..end].to_owned()
}
