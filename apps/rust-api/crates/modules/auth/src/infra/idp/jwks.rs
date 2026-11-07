//! A provider's JSON Web Key Set behind a cache (Go `idp/jwks.go`): keys are kept
//! [`JWKS_CACHE_TTL`], an unknown `kid` refetches at most once per [`JWKS_REFETCH_INTERVAL`], and a
//! known key outlives a provider outage (the stale key keeps serving).

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use jsonwebtoken::{Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use serde_json::{Map, Value};

use super::{IdpError, client};

/// How long fetched keys are trusted before a refetch (Go `jwksCacheTTL`).
pub const JWKS_CACHE_TTL: Duration = Duration::from_secs(24 * 60 * 60);
/// The floor between two fetches, so unknown `kid`s cannot hammer the provider (Go
/// `jwksRefetchInterval`).
pub const JWKS_REFETCH_INTERVAL: Duration = Duration::from_secs(60);

pub(super) type Claims = Map<String, Value>;

#[derive(Default)]
struct State {
    /// `None` until the first successful fetch.
    keys: Option<HashMap<String, DecodingKey>>,
    fetched_at: Option<Instant>,
    attempted_at: Option<Instant>,
}

/// One provider's keys.
pub(super) struct Jwks {
    url: String,
    state: Mutex<State>,
}

#[derive(Deserialize)]
struct KeySet {
    #[serde(default)]
    keys: Vec<Jwk>,
}

#[derive(Deserialize)]
struct Jwk {
    #[serde(default)]
    kid: String,
    #[serde(default)]
    kty: String,
    #[serde(default)]
    n: String,
    #[serde(default)]
    e: String,
}

fn elapsed_below(at: Option<Instant>, d: Duration) -> bool {
    at.is_some_and(|t| t.elapsed() < d)
}

impl Jwks {
    pub(super) fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            state: Mutex::new(State::default()),
        }
    }

    fn cached(&self, kid: &str) -> Option<DecodingKey> {
        let s = self.state.lock().ok()?;
        s.keys.as_ref().and_then(|k| k.get(kid)).cloned()
    }

    /// The key of `kid`, fetching the set when it is unknown or older than the TTL.
    async fn key(&self, kid: &str) -> Result<DecodingKey, IdpError> {
        let known = {
            let mut s = self
                .state
                .lock()
                .map_err(|_| IdpError::new("jwks: poisoned"))?;
            let known = s.keys.as_ref().and_then(|k| k.get(kid)).cloned();
            if let Some(k) = &known
                && elapsed_below(s.fetched_at, JWKS_CACHE_TTL)
            {
                return Ok(k.clone());
            }
            if s.keys.is_some() && elapsed_below(s.attempted_at, JWKS_REFETCH_INTERVAL) {
                return known.ok_or_else(|| IdpError::new(format!("jwks: unknown kid {kid:?}")));
            }
            s.attempted_at = Some(Instant::now());
            known
        };
        match self.fetch().await {
            Ok(keys) => {
                if let Ok(mut s) = self.state.lock() {
                    s.keys = Some(keys);
                    s.fetched_at = Some(Instant::now());
                }
            }
            // The provider is down: keep serving the stale key.
            Err(e) => return known.ok_or(e),
        }
        self.cached(kid)
            .ok_or_else(|| IdpError::new(format!("jwks: unknown kid {kid:?}")))
    }

    async fn fetch(&self) -> Result<HashMap<String, DecodingKey>, IdpError> {
        let res = client().get(&self.url).send().await?;
        if res.status() != reqwest::StatusCode::OK {
            return Err(IdpError::new(format!(
                "jwks: {} answered {}",
                self.url,
                res.status().as_u16()
            )));
        }
        let set: KeySet = res.json().await?;
        Ok(set
            .keys
            .into_iter()
            .filter(|k| k.kty == "RSA")
            .filter_map(|k| {
                DecodingKey::from_rsa_components(&k.n, &k.e)
                    .ok()
                    .map(|d| (k.kid, d))
            })
            .collect())
    }

    /// Checks an RS256 token signed by one of the keys: issuer one of `issuers`, `exp` required and
    /// in the future (no leeway, like Go), and at least one `aud` in `audiences`.
    pub(super) async fn verify(
        &self,
        token: &str,
        issuers: &[&str],
        audiences: &[String],
    ) -> Result<Claims, IdpError> {
        let header = jsonwebtoken::decode_header(token)?;
        if header.alg != Algorithm::RS256 {
            return Err(IdpError::new("jwks: algorithm not accepted"));
        }
        let key = self.key(header.kid.as_deref().unwrap_or_default()).await?;
        let mut v = Validation::new(Algorithm::RS256);
        v.leeway = 0;
        v.validate_nbf = true;
        v.set_issuer(issuers);
        v.set_audience(audiences);
        v.set_required_spec_claims(&["exp", "iss", "aud"]);
        let data = jsonwebtoken::decode::<Claims>(token, &key, &v)?;
        Ok(data.claims)
    }
}

/// The token's audiences: a string or an array of strings (Go `GetAudience`).
pub(super) fn audiences(claims: &Claims) -> Vec<String> {
    match claims.get("aud") {
        Some(Value::String(s)) => vec![s.clone()],
        Some(Value::Array(a)) => a
            .iter()
            .filter_map(|v| v.as_str().map(str::to_owned))
            .collect(),
        _ => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: a known kid is served from cache for 24 h; an unknown kid refetches at most once a minute"]
    fn cache_ttl_and_refetch_floor() {}

    #[test]
    #[ignore = "test ticket: unit: a failed refetch keeps serving the stale known key"]
    fn stale_key_on_outage() {}

    #[test]
    #[ignore = "test ticket: unit: verify refuses a non-RS256 token, a wrong issuer, a missing exp and an audience outside the list"]
    fn verify_rules() {}
}
