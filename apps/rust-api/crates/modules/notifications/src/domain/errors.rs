//! Refusals of the notifications module over the shared codes (Go `model/errors.go`).

use rb_kernel_core::{AppError, codes};

/// 400 `INVALID_PUSH_TOKEN`: not an Expo push token.
pub fn invalid_push_token() -> AppError {
    AppError::bad_request(codes::INVALID_PUSH_TOKEN, "invalid push token")
}
