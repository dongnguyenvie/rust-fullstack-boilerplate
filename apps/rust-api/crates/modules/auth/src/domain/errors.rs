//! Refusals of the auth module over the shared codes (Go `model/errors.go`). Each phase adds its
//! own functions here.

use rb_kernel_core::{AppError, codes};

/// 401 `SESSION_REVOKED`.
pub fn session_revoked() -> AppError {
    AppError::new(401, codes::SESSION_REVOKED, "session revoked")
}

/// 403 `CONSENT_REQUIRED`.
pub fn consent_required() -> AppError {
    AppError::forbidden(codes::CONSENT_REQUIRED, "consent required")
}

/// 403 `CONSENT_OUTDATED`.
pub fn consent_outdated() -> AppError {
    AppError::forbidden(codes::CONSENT_OUTDATED, "consent outdated")
}

/// 401 `UNAUTHENTICATED` for a token that does not verify.
pub fn invalid_access_token() -> AppError {
    AppError::unauthenticated("invalid or expired access token")
}

/// 401 `UNAUTHENTICATED` for a session that ended (ACC-36).
pub fn session_ended() -> AppError {
    AppError::unauthenticated("session ended")
}

/// 401 `INVALID_ID_TOKEN`: a provider token that does not verify, or an unconfigured provider.
pub fn invalid_id_token() -> AppError {
    AppError::new(401, codes::INVALID_ID_TOKEN, "invalid identity token")
}
