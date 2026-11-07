use rb_kernel_core::{AppError, codes};

use super::UseCases;

impl UseCases {
    /// The consent guard of member operations (Go `authport.ConsentGuard`, ACC-27): 403
    /// `CONSENT_REQUIRED` unless the member accepted the current Terms and Privacy.
    pub async fn require_consent(&self, user_id: &str) -> Result<(), AppError> {
        if self.consumers.consent.has_current_consent(user_id).await? {
            Ok(())
        } else {
            Err(AppError::forbidden(
                codes::CONSENT_REQUIRED,
                "consent required",
            ))
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: require_consent refuses without current consent (403 CONSENT_REQUIRED)"]
    fn require_consent_rules() {}
}
