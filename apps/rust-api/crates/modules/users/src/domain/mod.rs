//! Entities and rules of the users module (no IO).

mod errors;
mod first_name;
mod user;

pub use errors::{
    invalid_first_name, not_found, onboarding_incomplete_consent, onboarding_incomplete_step,
};
pub use first_name::clean_first_name;
pub use user::{OnboardingStatus, User, contact_email, onboarding_status};

/// The first name length limit, in characters after trimming (ACC-181).
pub const FIRST_NAME_MAX: usize = 30;
