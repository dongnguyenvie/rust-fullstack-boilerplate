use rb_kernel_core::AppError;
use rb_kernel_core::enums::AuthProvider;
use rb_mod_auth_port::AuthPayload;

use super::UseCases;
use super::otp::OtpKind;
use super::sign_in::{SignInContext, VerifiedSignIn};

impl UseCases {
    /// The verified E.164 number of a phone challenge, burning it (Go `VerifyOtp.Phone`, ACC-152).
    pub async fn verify_phone_code(
        &self,
        challenge_id: &str,
        code: &str,
    ) -> Result<String, AppError> {
        self.verify_otp(OtpKind::Phone, challenge_id, code).await
    }

    /// Signs in with an SMS code (Go `VerifyPhoneOtp`, ACC-152): the first verify signs up a
    /// phone-only member.
    pub async fn verify_phone_otp(
        &self,
        challenge_id: &str,
        code: &str,
        sc: &SignInContext,
    ) -> Result<AuthPayload, AppError> {
        let e164 = self.verify_phone_code(challenge_id, code).await?;
        let v = VerifiedSignIn {
            provider: AuthProvider::Phone,
            subject: e164,
            email: None,
            email_verified: false,
            name: None,
        };
        self.sign_in(&v, sc).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: verifyPhoneOtp signs up a phone-only member (synthetic email hidden) and signs in after"]
    fn verify_phone_otp_rules() {}
}
