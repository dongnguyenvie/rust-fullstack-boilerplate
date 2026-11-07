//! Refusals of the users module over the shared codes (Go `model/errors.go`).

use rb_kernel_core::{AppError, codes};

use super::user::step_name;
use rb_kernel_core::enums::OnboardingStep;

/// 400 `INVALID_FIRST_NAME`.
pub fn invalid_first_name() -> AppError {
    AppError::bad_request(codes::INVALID_FIRST_NAME, "invalid first name")
}

/// 404 `NOT_FOUND`.
pub fn not_found() -> AppError {
    AppError::new(404, codes::NOT_FOUND, "not found")
}

/// 400 `ONBOARDING_INCOMPLETE` with `nextStep`.
pub fn onboarding_incomplete_step(next: OnboardingStep) -> AppError {
    AppError::bad_request(codes::ONBOARDING_INCOMPLETE, "onboarding incomplete")
        .with_extra("nextStep", step_name(next))
}

/// 400 `ONBOARDING_INCOMPLETE` with `consentRequired`.
pub fn onboarding_incomplete_consent() -> AppError {
    AppError::bad_request(codes::ONBOARDING_INCOMPLETE, "onboarding incomplete")
        .with_extra("consentRequired", true)
}
