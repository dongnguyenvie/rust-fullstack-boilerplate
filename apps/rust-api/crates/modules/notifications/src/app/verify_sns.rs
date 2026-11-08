//! SES events through SNS, verification (Go `biz/verify_sns.go`, MKT-20, ENG-568): the SNS
//! signature is checked against the AWS signing certificate, the topic must be in
//! `SES_SNS_TOPIC_ARNS`, and the certificate URL must be an SNS host over https. The certificate
//! fetch is bounded (timeout, no redirect, 64 KiB) and cached by URL.

use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::Duration;

use aws_lc_rs::signature::{
    RSA_PKCS1_2048_8192_SHA1_FOR_LEGACY_USE_ONLY, RSA_PKCS1_2048_8192_SHA256, UnparsedPublicKey,
    VerificationAlgorithm,
};
use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use rb_kernel_core::AppError;

use super::UseCases;
use super::sns_events::SnsEnvelope;

/// The certificate fetch deadline.
const FETCH_TIMEOUT: Duration = Duration::from_secs(8);
/// The largest signing certificate read.
const CERT_MAX: usize = 64 << 10;
/// The most certificates kept (SNS rotates a few per region).
const CACHE_MAX: usize = 32;

/// The signed keys of each envelope type, in signing order.
fn signed_keys(kind: &str) -> Option<&'static [&'static str]> {
    match kind {
        "Notification" => Some(&[
            "Message",
            "MessageId",
            "Subject",
            "Timestamp",
            "TopicArn",
            "Type",
        ]),
        "SubscriptionConfirmation" | "UnsubscribeConfirmation" => Some(&[
            "Message",
            "MessageId",
            "SubscribeURL",
            "Timestamp",
            "Token",
            "TopicArn",
            "Type",
        ]),
        _ => None,
    }
}

impl SnsEnvelope {
    fn field(&self, key: &str) -> &str {
        match key {
            "Message" => &self.message,
            "MessageId" => &self.message_id,
            "Subject" => &self.subject,
            "Timestamp" => &self.timestamp,
            "TopicArn" => &self.topic_arn,
            "Type" => &self.r#type,
            "SubscribeURL" => &self.subscribe_url,
            "Token" => &self.token,
            _ => "",
        }
    }
}

/// `sns.<region>.amazonaws.com[.cn]`.
fn is_sns_host(host: &str) -> bool {
    let rest = host.strip_prefix("sns.").unwrap_or("");
    let region = rest
        .strip_suffix(".amazonaws.com.cn")
        .or_else(|| rest.strip_suffix(".amazonaws.com"));
    region.is_some_and(|r| {
        !r.is_empty()
            && r.bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    })
}

/// An https URL on an SNS host whose path ends with `suffix`.
fn is_sns_url(raw: &str, suffix: &str) -> bool {
    reqwest::Url::parse(raw).is_ok_and(|u| {
        u.scheme() == "https"
            && u.port().is_none()
            && u.host_str().is_some_and(is_sns_host)
            && u.path().ends_with(suffix)
    })
}

/// Verifies SNS envelopes. One instance serves the webhook, so the certificates it fetched stay
/// cached.
pub struct VerifySns {
    topics: HashSet<String>,
    client: reqwest::Client,
    /// The RSA public key (PKCS#1 DER) of each signing certificate, by URL.
    keys: Mutex<HashMap<String, Vec<u8>>>,
}

impl VerifySns {
    /// A verifier for the topics of `SES_SNS_TOPIC_ARNS`.
    pub fn new(topics: &[String]) -> Self {
        Self {
            topics: topics
                .iter()
                .map(|t| t.trim().to_owned())
                .filter(|t| !t.is_empty())
                .collect(),
            client: reqwest::Client::builder()
                .timeout(FETCH_TIMEOUT)
                .redirect(reqwest::redirect::Policy::none())
                .build()
                .unwrap_or_default(),
            keys: Mutex::new(HashMap::new()),
        }
    }

    /// False when no topic is configured: the endpoint then refuses every call.
    pub fn enabled(&self) -> bool {
        !self.topics.is_empty()
    }

    /// Reports an envelope from an allowed topic with a valid signature.
    pub async fn verify(&self, e: &SnsEnvelope) -> bool {
        let Some(keys) = signed_keys(&e.r#type) else {
            return false;
        };
        if !self.topics.contains(&e.topic_arn) || !is_sns_url(&e.signing_cert_url, ".pem") {
            return false;
        }
        let alg: &'static dyn VerificationAlgorithm = match e.signature_version.as_str() {
            "1" => &RSA_PKCS1_2048_8192_SHA1_FOR_LEGACY_USE_ONLY,
            "2" => &RSA_PKCS1_2048_8192_SHA256,
            _ => return false,
        };
        let mut payload = String::new();
        for k in keys {
            let v = e.field(k);
            // Subject is signed only when present.
            if !v.is_empty() || *k != "Subject" {
                payload.push_str(k);
                payload.push('\n');
                payload.push_str(v);
                payload.push('\n');
            }
        }
        let Ok(sig) = STANDARD.decode(&e.signature) else {
            return false;
        };
        let key = match self.public_key(&e.signing_cert_url).await {
            Ok(k) => k,
            Err(err) => {
                tracing::warn!(err = %err, "sns verify failed");
                return false;
            }
        };
        UnparsedPublicKey::new(alg, key)
            .verify(payload.as_bytes(), &sig)
            .is_ok()
    }

    /// Answers a SubscriptionConfirmation: SNS waits for a GET on `SubscribeURL`.
    pub async fn confirm(&self, e: &SnsEnvelope) -> Result<(), AppError> {
        if !is_sns_url(&e.subscribe_url, "") {
            return Ok(());
        }
        let res = self
            .client
            .get(&e.subscribe_url)
            .send()
            .await
            .map_err(|err| AppError::internal(format!("confirming sns subscription: {err}")))?;
        tracing::info!(topic = %e.topic_arn, status = res.status().as_u16(), "sns subscription confirmed");
        Ok(())
    }

    async fn public_key(&self, url: &str) -> Result<Vec<u8>, String> {
        if let Some(k) = self.cached(url) {
            return Ok(k);
        }
        let mut res = self
            .client
            .get(url)
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            return Err(format!("signing cert {}", res.status().as_u16()));
        }
        let mut raw = Vec::new();
        while let Some(chunk) = res.chunk().await.map_err(|e| e.to_string())? {
            if raw.len() + chunk.len() > CERT_MAX {
                return Err("signing cert too large".to_owned());
            }
            raw.extend_from_slice(&chunk);
        }
        let (_, pem) = x509_parser::pem::parse_x509_pem(&raw)
            .map_err(|_| "signing cert: not PEM".to_owned())?;
        let cert = pem.parse_x509().map_err(|e| e.to_string())?;
        let key = cert.public_key().subject_public_key.data.to_vec();
        if let Ok(mut m) = self.keys.lock() {
            if m.len() >= CACHE_MAX {
                m.clear();
            }
            m.insert(url.to_owned(), key.clone());
        }
        Ok(key)
    }

    fn cached(&self, url: &str) -> Option<Vec<u8>> {
        self.keys.lock().ok()?.get(url).cloned()
    }
}

impl UseCases {
    /// False when `SES_SNS_TOPIC_ARNS` is empty: the SES endpoint refuses every call.
    pub fn sns_enabled(&self) -> bool {
        self.sns.enabled()
    }

    /// Reports an envelope from an allowed topic with a valid signature.
    pub async fn verify_sns(&self, e: &SnsEnvelope) -> bool {
        self.sns.verify(e).await
    }

    /// Answers a SubscriptionConfirmation.
    pub async fn confirm_sns(&self, e: &SnsEnvelope) -> Result<(), AppError> {
        self.sns.confirm(e).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: verify accepts a Notification and a SubscriptionConfirmation signed with versions 1 and 2 (generated key, cert served by a local server), refuses a topic outside the allow-list, a cert URL off the SNS host / http / not .pem, an unknown type or version, a bad signature; Subject signed only when present"]
    fn verify_sns_signature() {}

    use super::is_sns_host;

    #[test]
    fn sns_host_allow_list() {
        assert!(is_sns_host("sns.us-east-1.amazonaws.com"));
        assert!(is_sns_host("sns.cn-north-1.amazonaws.com.cn"));
        for bad in [
            "sns.evil.com",
            "sns.x.amazonaws.com.evil.com",
            "sns.US-EAST-1.amazonaws.com",
            "sns..amazonaws.com",
            "xsns.us-east-1.amazonaws.com",
            "us-east-1.amazonaws.com",
            "",
        ] {
            assert!(!is_sns_host(bad), "{bad}");
        }
    }

    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): http: the certificate fetch is cached by URL, refuses a redirect, a non-200 and a body over 64 KiB"]
    fn sns_cert_fetch_bounds() {}
}
