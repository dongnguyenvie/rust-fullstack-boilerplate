use rb_kernel_core::AppError;
use rb_kernel_core::enums::AuthProvider;
use rb_mod_auth_port::AuthPayload;

use super::UseCases;
use super::sign_in::{SignInContext, VerifiedSignIn};

/// What `signInWithApple` takes besides the sign-in context.
#[derive(Debug, Clone, Default)]
pub struct AppleSignIn {
    pub identity_token: String,
    pub raw_nonce: String,
    /// Apple sends the name on the first sign-in only.
    pub given_name: String,
    pub family_name: String,
    /// Exchanged so the grant can be revoked (ACC-17); empty skips it.
    pub authorization_code: String,
}

impl UseCases {
    /// Signs in with an Apple identity token and stores the grant (Go `SignInWithApple`,
    /// ACC-13..17): the name is the one the client sends, never the token's.
    pub async fn sign_in_with_apple(
        &self,
        input: &AppleSignIn,
        sc: &SignInContext,
    ) -> Result<AuthPayload, AppError> {
        let v = self
            .verify_apple(&input.identity_token, &input.raw_nonce)
            .await?;
        let subject = v.subject.clone();
        let audience = v.audience.clone();
        let mut signed = VerifiedSignIn::from_identity(AuthProvider::Apple, v);
        let name = [input.given_name.as_str(), input.family_name.as_str()]
            .iter()
            .filter(|s| !s.is_empty())
            .copied()
            .collect::<Vec<_>>()
            .join(" ");
        let name = name.trim();
        signed.name = (!name.is_empty()).then(|| name.to_owned());
        let payload = self.sign_in(&signed, sc).await?;
        if !input.authorization_code.is_empty() && !audience.is_empty() {
            self.store_apple_grant(&subject, &input.authorization_code, &audience)
                .await;
        }
        Ok(payload)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: signInWithApple joins givenName and familyName, ignores the token name, stores the grant only with a code and an audience"]
    fn sign_in_with_apple_rules() {}
}
