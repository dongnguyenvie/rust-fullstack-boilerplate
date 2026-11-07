//! The token checks of each provider (Go `idp/verifier.go`, ACC-13..16, ACC-170..178).

use async_trait::async_trait;
use rb_infra_security::sha256_hex;
use rb_mod_auth_port::VerifiedIdentity;
use serde::Deserialize;
use serde_json::Value;

use crate::app::{IdentityVerifier, IdpError as BoxError};

use super::jwks::{Claims, Jwks, audiences};
use super::{
    APPLE_ISSUER, FACEBOOK_ISSUER, GOOGLE_CERTS_URL, GOOGLE_ISSUERS, GRAPH_URL, IdpError, client,
};

/// The verifier over the providers' JWKS caches (Go `idp.Verifier`).
pub struct Verifier {
    google: Jwks,
    apple: Jwks,
    facebook: Jwks,
}

impl Default for Verifier {
    fn default() -> Self {
        Self::new()
    }
}

impl Verifier {
    /// The caches start empty; the first token of each provider fetches its keys.
    pub fn new() -> Self {
        Self {
            google: Jwks::new(GOOGLE_CERTS_URL),
            apple: Jwks::new(format!("{APPLE_ISSUER}/auth/keys")),
            facebook: Jwks::new(format!("{FACEBOOK_ISSUER}/.well-known/oauth/openid/jwks/")),
        }
    }
}

/// A trimmed, lower-cased e-mail, `None` when absent or blank (Go `lowerEmail`).
fn lower_email(v: Option<&Value>) -> Option<String> {
    let s = v?.as_str()?.trim();
    (!s.is_empty()).then(|| s.to_lowercase())
}

/// A string claim as is (Go `str`).
fn string(v: Option<&Value>) -> Option<String> {
    v?.as_str().map(str::to_owned)
}

fn claim<'a>(c: &'a Claims, k: &str) -> &'a str {
    c.get(k).and_then(Value::as_str).unwrap_or_default()
}

#[async_trait]
impl IdentityVerifier for Verifier {
    async fn google(
        &self,
        id_token: &str,
        audiences_ok: &[String],
    ) -> Result<VerifiedIdentity, BoxError> {
        let c = self
            .google
            .verify(id_token, &GOOGLE_ISSUERS, audiences_ok)
            .await?;
        let sub = claim(&c, "sub");
        if sub.is_empty() {
            return Err(boxed("google: audience or subject"));
        }
        Ok(VerifiedIdentity {
            subject: sub.to_owned(),
            email: lower_email(c.get("email")),
            email_verified: c.get("email_verified") == Some(&Value::Bool(true)),
            name: string(c.get("name")),
            audience: String::new(),
        })
    }

    async fn apple(
        &self,
        identity_token: &str,
        raw_nonce: &str,
        audiences_ok: &[String],
    ) -> Result<VerifiedIdentity, BoxError> {
        let c = self
            .apple
            .verify(identity_token, &[APPLE_ISSUER], audiences_ok)
            .await?;
        let sub = claim(&c, "sub");
        if sub.is_empty() || claim(&c, "nonce") != sha256_hex(raw_nonce.as_bytes()) {
            return Err(boxed("apple: bad nonce"));
        }
        let verified = matches!(c.get("email_verified"), Some(Value::Bool(true)))
            || matches!(c.get("email_verified"), Some(Value::String(s)) if s == "true");
        Ok(VerifiedIdentity {
            subject: sub.to_owned(),
            email: lower_email(c.get("email")),
            email_verified: verified,
            name: None,
            audience: audiences(&c).into_iter().next().unwrap_or_default(),
        })
    }

    async fn facebook_limited(
        &self,
        token: &str,
        app_id: &str,
        nonce: &str,
    ) -> Result<VerifiedIdentity, BoxError> {
        let c = self
            .facebook
            .verify(token, &[FACEBOOK_ISSUER], &[app_id.to_owned()])
            .await?;
        let sub = claim(&c, "sub");
        if sub.is_empty() || claim(&c, "nonce") != nonce {
            return Err(boxed("facebook: bad nonce"));
        }
        Ok(VerifiedIdentity {
            subject: sub.to_owned(),
            email: lower_email(c.get("email")),
            email_verified: false,
            name: string(c.get("given_name")),
            audience: String::new(),
        })
    }

    async fn facebook_access_token(
        &self,
        token: &str,
        app_id: &str,
        app_secret: &str,
    ) -> Result<VerifiedIdentity, BoxError> {
        #[derive(Deserialize, Default)]
        #[serde(default)]
        struct DebugData {
            is_valid: bool,
            app_id: String,
            user_id: String,
            expires_at: i64,
        }
        #[derive(Deserialize, Default)]
        #[serde(default)]
        struct Debug {
            data: DebugData,
        }
        #[derive(Deserialize, Default)]
        #[serde(default)]
        struct Me {
            id: String,
            email: String,
            first_name: String,
        }
        let app_token = format!("{app_id}|{app_secret}");
        let debug: Debug = graph(
            "/debug_token",
            &[("input_token", token), ("access_token", &app_token)],
        )
        .await?;
        let d = debug.data;
        if !d.is_valid || d.app_id != app_id || d.user_id.is_empty() {
            return Err(boxed("facebook: invalid token"));
        }
        if d.expires_at != 0 && d.expires_at <= chrono::Utc::now().timestamp() {
            return Err(boxed("facebook: expired"));
        }
        let me: Me = graph(
            "/me",
            &[("fields", "id,email,first_name"), ("access_token", token)],
        )
        .await?;
        if me.id != d.user_id {
            return Err(boxed("facebook: subject mismatch"));
        }
        Ok(VerifiedIdentity {
            subject: me.id,
            email: lower_email(Some(&Value::String(me.email))),
            email_verified: false,
            name: (!me.first_name.is_empty()).then_some(me.first_name),
            audience: String::new(),
        })
    }
}

/// A refusal as the trait answers it.
fn boxed(msg: impl Into<String>) -> BoxError {
    Box::new(IdpError::new(msg))
}

/// A Graph API GET (Go `graph`): anything but 200 is an error.
async fn graph<T: serde::de::DeserializeOwned>(
    path: &str,
    params: &[(&str, &str)],
) -> Result<T, BoxError> {
    let url = reqwest::Url::parse_with_params(&format!("{GRAPH_URL}{path}"), params)
        .map_err(|e| IdpError::new(e.to_string()))?;
    let res = client().get(url).send().await?;
    if res.status() != reqwest::StatusCode::OK {
        return Err(boxed(format!("graph {}", res.status().as_u16())));
    }
    Ok(res.json().await?)
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: google answers sub, lower-cased email, email_verified and name; an empty sub is refused"]
    fn google_fields() {}

    #[test]
    #[ignore = "test ticket: unit: apple refuses a nonce that is not hex sha256(rawNonce); email_verified true or \"true\"; audience is the first aud"]
    fn apple_nonce_and_audience() {}

    #[test]
    #[ignore = "test ticket: unit: facebook limited checks issuer, app id audience and nonce; given_name is the name"]
    fn facebook_limited_rules() {}

    #[test]
    #[ignore = "test ticket: unit: facebook access token refuses invalid, other app, expired and a /me id unlike debug_token user_id"]
    fn facebook_access_token_rules() {}
}
