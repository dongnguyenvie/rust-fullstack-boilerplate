use rb_kernel_core::AppError;
use rb_kernel_core::enums::AuthProvider;
use rb_mod_auth_port::AuthPayload;

use super::UseCases;
use super::sign_in::{SignInContext, VerifiedSignIn};

impl UseCases {
    /// Signs in with a Google ID token (Go `SignInWithGoogle`, ACC-13..15): the first sign-in
    /// signs up.
    pub async fn sign_in_with_google(
        &self,
        id_token: &str,
        sc: &SignInContext,
    ) -> Result<AuthPayload, AppError> {
        let v = self.verify_google(id_token).await?;
        self.sign_in(&VerifiedSignIn::from_identity(AuthProvider::Google, v), sc)
            .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: signInWithGoogle refuses an unverified token with INVALID_ID_TOKEN and signs a verified one in"]
    fn sign_in_with_google_rules() {}
}
