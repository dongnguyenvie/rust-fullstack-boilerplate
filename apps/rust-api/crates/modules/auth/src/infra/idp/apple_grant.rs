//! Sign in with Apple grants (Go `idp/apple_grant.go`, ACC-17, ACC-63): the authorization code is
//! exchanged for a refresh token, stored encrypted, and revoked when the account is deleted. Off
//! (every call a no-op) until `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` are set.

use std::sync::Arc;
use std::time::Duration;

use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use jsonwebtoken::{Algorithm, EncodingKey, Header};
use rb_infra_security::Cipher;
use serde::{Deserialize, Serialize};

use async_trait::async_trait;

use super::{APPLE_ISSUER, IdpError, client};
use crate::app::{AppleGrants, IdpError as BoxError};

/// The lifetime of the client-secret JWT (Go `clientSecretTTL`).
pub const CLIENT_SECRET_TTL: Duration = Duration::from_secs(5 * 60);

/// The Sign in with Apple key of the team.
#[derive(Clone, Default)]
pub struct AppleKey {
    pub team_id: String,
    pub key_id: String,
    /// The .p8 PEM, or base64 of it.
    pub private_key: String,
}

/// The code exchange and revoke calls (Go `idp.AppleGrants`).
pub struct AppleSignIn {
    key: AppleKey,
    cipher: Arc<dyn Cipher>,
}

#[derive(Serialize)]
struct SecretClaims<'a> {
    iss: &'a str,
    iat: i64,
    exp: i64,
    aud: [&'a str; 1],
    sub: &'a str,
}

impl AppleSignIn {
    pub fn new(key: AppleKey, cipher: Arc<dyn Cipher>) -> Self {
        Self { key, cipher }
    }

    fn configured(&self) -> bool {
        !self.key.team_id.is_empty()
            && !self.key.key_id.is_empty()
            && !self.key.private_key.is_empty()
    }
}

#[async_trait]
impl AppleGrants for AppleSignIn {
    /// Trades the code for a refresh token and answers it encrypted; empty when Apple is not
    /// configured or any step fails (best effort, logged).
    async fn exchange(&self, authorization_code: &str, client_id: &str) -> String {
        if !self.configured() {
            return String::new();
        }
        match self.try_exchange(authorization_code, client_id).await {
            Ok(enc) => enc,
            Err(e) => {
                tracing::warn!(error = %e, "apple_code_exchange_failed");
                String::new()
            }
        }
    }

    /// Gives the grant back to Apple; a no-op when Apple is not configured. An error asks the
    /// caller (the `users.revoke-apple-grant` job) to retry.
    async fn revoke(&self, refresh_token_enc: &str, client_id: &str) -> Result<(), BoxError> {
        if !self.configured() {
            return Ok(());
        }
        Ok(self.try_revoke(refresh_token_enc, client_id).await?)
    }
}

impl AppleSignIn {
    async fn try_exchange(&self, code: &str, client_id: &str) -> Result<String, IdpError> {
        #[derive(Deserialize, Default)]
        #[serde(default)]
        struct Body {
            refresh_token: String,
        }
        let secret = self.client_secret(client_id)?;
        let res = client()
            .post(format!("{APPLE_ISSUER}/auth/token"))
            .form(&[
                ("client_id", client_id),
                ("client_secret", &secret),
                ("code", code),
                ("grant_type", "authorization_code"),
            ])
            .send()
            .await?;
        if res.status() != reqwest::StatusCode::OK {
            return Err(IdpError::new(format!("status {}", res.status().as_u16())));
        }
        // An unreadable body or no refresh token is no grant, not logged (Go).
        let Ok(body) = res.json::<Body>().await else {
            return Ok(String::new());
        };
        if body.refresh_token.is_empty() {
            return Ok(String::new());
        }
        self.cipher
            .encrypt(&body.refresh_token)
            .map_err(|e| IdpError::new(e.to_string()))
    }

    async fn try_revoke(&self, refresh_token_enc: &str, client_id: &str) -> Result<(), IdpError> {
        let token = self
            .cipher
            .decrypt(refresh_token_enc)
            .map_err(|e| IdpError::new(e.to_string()))?;
        let secret = self.client_secret(client_id)?;
        let res = client()
            .post(format!("{APPLE_ISSUER}/auth/revoke"))
            .form(&[
                ("client_id", client_id),
                ("client_secret", secret.as_str()),
                ("token", token.as_str()),
                ("token_type_hint", "refresh_token"),
            ])
            .send()
            .await?;
        if res.status() != reqwest::StatusCode::OK {
            return Err(IdpError::new(format!(
                "apple revoke failed with status {}",
                res.status().as_u16()
            )));
        }
        Ok(())
    }

    /// The ES256 client secret: `iss` team, `sub` client id, `aud` Apple, 5 minutes, `kid` header.
    fn client_secret(&self, client_id: &str) -> Result<String, IdpError> {
        let key = parse_p8(&self.key.private_key)?;
        let now = chrono::Utc::now().timestamp();
        let ttl = i64::try_from(CLIENT_SECRET_TTL.as_secs()).unwrap_or(300);
        let mut header = Header::new(Algorithm::ES256);
        header.kid = Some(self.key.key_id.clone());
        let claims = SecretClaims {
            iss: &self.key.team_id,
            iat: now,
            exp: now + ttl,
            aud: [APPLE_ISSUER],
            sub: client_id,
        };
        Ok(jsonwebtoken::encode(&header, &claims, &key)?)
    }
}

/// The EC key of a .p8: PEM as is, or base64 of the PEM (Go `parseP8`).
fn parse_p8(raw: &str) -> Result<EncodingKey, IdpError> {
    let text = if raw.contains("BEGIN") {
        raw.to_owned()
    } else {
        let bytes = STANDARD
            .decode(raw.trim())
            .map_err(|e| IdpError::new(format!("APPLE_PRIVATE_KEY: {e}")))?;
        String::from_utf8(bytes).map_err(|e| IdpError::new(format!("APPLE_PRIVATE_KEY: {e}")))?
    };
    EncodingKey::from_ec_pem(text.as_bytes())
        .map_err(|e| IdpError::new(format!("APPLE_PRIVATE_KEY: {e}")))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: exchange and revoke are no-ops without team id, key id or private key"]
    fn unconfigured_noop() {}

    #[test]
    #[ignore = "test ticket: unit: client_secret is ES256 with kid, iss team, sub client id, aud appleid, exp iat+300; parse_p8 takes PEM or base64 PEM"]
    fn client_secret_claims() {}

    #[test]
    #[ignore = "test ticket: unit: exchange answers the refresh token encrypted with the cipher, empty on non-200 or no refresh_token"]
    fn exchange_encrypts() {}
}
