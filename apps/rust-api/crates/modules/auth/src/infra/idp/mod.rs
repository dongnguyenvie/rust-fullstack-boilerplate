//! The identity providers (Go `module/auth/idp`): the JWKS cache, the Google / Apple / Facebook
//! token verifiers and the Sign in with Apple grants (code exchange, revoke). Every call goes to a
//! fixed provider endpoint (ENG-568: no `safeget` needed) through one client capped at 8 s, like
//! Go's `httpClient`.

mod apple_grant;
mod jwks;
#[cfg(test)]
mod testidp;
mod verifier;

pub use apple_grant::{AppleKey, AppleSignIn};
pub use verifier::Verifier;

use std::sync::LazyLock;
use std::time::Duration;

/// The bound of every provider call (Go `httpClient.Timeout`).
pub const HTTP_TIMEOUT: Duration = Duration::from_secs(8);

/// The issuer of Apple identity tokens and the audience of the Apple client secret.
pub const APPLE_ISSUER: &str = "https://appleid.apple.com";
/// The issuer of Facebook Limited Login tokens.
pub const FACEBOOK_ISSUER: &str = "https://www.facebook.com";
/// The Graph API base of the classic access-token check.
pub const GRAPH_URL: &str = "https://graph.facebook.com";
/// Google's signing keys (what `google.golang.org/api/idtoken` reads).
pub const GOOGLE_CERTS_URL: &str = "https://www.googleapis.com/oauth2/v3/certs";
/// The issuers Google signs with (`idtoken.Validate` accepts both).
pub const GOOGLE_ISSUERS: [&str; 2] = ["accounts.google.com", "https://accounts.google.com"];

/// The shared provider client.
static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(HTTP_TIMEOUT)
        .build()
        .unwrap_or_default()
});

fn client() -> &'static reqwest::Client {
    &CLIENT
}

/// A provider failure (boxed into `app::IdpError` at the trait boundary).
#[derive(Debug)]
pub(crate) struct IdpError(pub String);

impl std::fmt::Display for IdpError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for IdpError {}

impl IdpError {
    pub(crate) fn new(msg: impl Into<String>) -> Self {
        Self(msg.into())
    }
}

impl From<reqwest::Error> for IdpError {
    fn from(e: reqwest::Error) -> Self {
        Self(e.to_string())
    }
}

impl From<jsonwebtoken::errors::Error> for IdpError {
    fn from(e: jsonwebtoken::errors::Error) -> Self {
        Self(e.to_string())
    }
}
