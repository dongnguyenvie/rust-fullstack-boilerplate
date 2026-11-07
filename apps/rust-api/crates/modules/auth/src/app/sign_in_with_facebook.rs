use rb_kernel_core::AppError;
use rb_kernel_core::enums::{AuthProvider, FacebookTokenKind};
use rb_mod_auth_port::AuthPayload;

use super::UseCases;
use super::sign_in::{SignInContext, VerifiedSignIn};

impl UseCases {
    /// Signs in with a Facebook token of either kind (Go `SignInWithFacebook`, ACC-170..174).
    pub async fn sign_in_with_facebook(
        &self,
        token: &str,
        kind: FacebookTokenKind,
        nonce: &str,
        sc: &SignInContext,
    ) -> Result<AuthPayload, AppError> {
        let v = self.verify_facebook(token, kind, nonce).await?;
        self.sign_in(
            &VerifiedSignIn::from_identity(AuthProvider::Facebook, v),
            sc,
        )
        .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: signInWithFacebook verifies by kind (Limited Login needs a nonce) and never links by email (ACC-174)"]
    fn sign_in_with_facebook_rules() {}
}
