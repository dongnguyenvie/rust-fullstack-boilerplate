use std::time::Duration;

use jsonwebtoken::{Algorithm, EncodingKey, Header};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tokio::sync::Mutex;

use crate::{BoxFuture, ERROR_DEVICE_NOT_REGISTERED, Message, PushError, Sender, Ticket};

const SCOPE: &str = "https://www.googleapis.com/auth/firebase.messaging";
const DEFAULT_TOKEN_URI: &str = "https://oauth2.googleapis.com/token";

/// The service account of the Firebase project (`FCM_*`).
#[derive(Debug, Clone)]
pub struct FcmOptions {
    pub project_id: String,
    pub client_email: String,
    /// PEM private key of the service account.
    pub private_key: String,
    /// Empty means Google's token endpoint.
    pub token_uri: String,
}

#[derive(Serialize)]
struct Claims<'a> {
    iss: &'a str,
    scope: &'a str,
    aud: &'a str,
    iat: i64,
    exp: i64,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    #[serde(default)]
    expires_in: i64,
}

struct Cached {
    token: String,
    expires_at: i64,
}

/// FCM HTTP v1 over reqwest.
pub struct FcmSender {
    client: reqwest::Client,
    options: FcmOptions,
    cached: Mutex<Option<Cached>>,
}

impl FcmSender {
    pub fn new(options: FcmOptions) -> Result<Self, PushError> {
        if options.project_id.is_empty()
            || options.client_email.is_empty()
            || options.private_key.is_empty()
        {
            return Err(PushError::Config(
                "fcm needs project id, client email and private key".into(),
            ));
        }
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(15))
            .build()
            .map_err(|e| PushError::Config(e.to_string()))?;
        Ok(Self {
            client,
            options,
            cached: Mutex::new(None),
        })
    }

    fn token_uri(&self) -> &str {
        if self.options.token_uri.is_empty() {
            DEFAULT_TOKEN_URI
        } else {
            &self.options.token_uri
        }
    }

    /// The OAuth token exchange request (signed JWT assertion), not sent.
    pub fn build_token_request(&self, now: i64) -> Result<reqwest::Request, PushError> {
        let claims = Claims {
            iss: &self.options.client_email,
            scope: SCOPE,
            aud: self.token_uri(),
            iat: now,
            exp: now + 3600,
        };
        let key = EncodingKey::from_rsa_pem(self.options.private_key.as_bytes())
            .map_err(|e| PushError::Config(format!("fcm private key: {e}")))?;
        let assertion = jsonwebtoken::encode(&Header::new(Algorithm::RS256), &claims, &key)
            .map_err(|e| PushError::Config(format!("fcm assertion: {e}")))?;
        self.client
            .post(self.token_uri())
            .form(&[
                ("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer"),
                ("assertion", assertion.as_str()),
            ])
            .build()
            .map_err(|e| PushError::Config(e.to_string()))
    }

    /// The JSON body of one `messages:send` call.
    pub fn message_body(m: &Message) -> Value {
        let mut notification = serde_json::Map::new();
        if !m.title.is_empty() {
            notification.insert("title".into(), json!(m.title));
        }
        if !m.body.is_empty() {
            notification.insert("body".into(), json!(m.body));
        }
        // FCM data values are strings.
        let data: serde_json::Map<String, Value> = m
            .data
            .iter()
            .map(|(k, v)| {
                (
                    k.clone(),
                    Value::String(v.as_str().map_or_else(|| v.to_string(), str::to_owned)),
                )
            })
            .collect();
        let mut android = serde_json::Map::new();
        android.insert(
            "priority".into(),
            json!(if m.priority == "high" {
                "HIGH"
            } else {
                "NORMAL"
            }),
        );
        if let Some(ttl) = m.ttl {
            android.insert("ttl".into(), json!(format!("{ttl}s")));
        }
        if !m.collapse_id.is_empty() {
            android.insert("collapse_key".into(), json!(m.collapse_id));
        }
        let mut android_notification = serde_json::Map::new();
        if !m.channel_id.is_empty() {
            android_notification.insert("channel_id".into(), json!(m.channel_id));
        }
        if !m.sound.is_empty() {
            android_notification.insert("sound".into(), json!(m.sound));
        }
        if !android_notification.is_empty() {
            android.insert("notification".into(), Value::Object(android_notification));
        }
        let mut message = serde_json::Map::new();
        message.insert("token".into(), json!(m.to));
        if !notification.is_empty() {
            message.insert("notification".into(), Value::Object(notification));
        }
        if !data.is_empty() {
            message.insert("data".into(), Value::Object(data));
        }
        message.insert("android".into(), Value::Object(android));
        json!({ "message": message })
    }

    /// One `messages:send` request, not sent.
    pub fn build_message_request(
        &self,
        access_token: &str,
        m: &Message,
    ) -> Result<reqwest::Request, PushError> {
        let url = format!(
            "https://fcm.googleapis.com/v1/projects/{}/messages:send",
            self.options.project_id
        );
        self.client
            .post(url)
            .bearer_auth(access_token)
            .json(&Self::message_body(m))
            .build()
            .map_err(|e| PushError::Send(e.to_string()))
    }

    async fn access_token(&self) -> Result<String, PushError> {
        let now = chrono::Utc::now().timestamp();
        let mut cached = self.cached.lock().await;
        if let Some(c) = cached.as_ref().filter(|c| c.expires_at - 60 > now) {
            return Ok(c.token.clone());
        }
        let response = self
            .client
            .execute(self.build_token_request(now)?)
            .await
            .map_err(|e| PushError::Send(format!("fcm oauth: {e}")))?;
        if !response.status().is_success() {
            return Err(PushError::Send(format!(
                "fcm oauth status {}",
                response.status()
            )));
        }
        let parsed: TokenResponse = response
            .json()
            .await
            .map_err(|e| PushError::Send(format!("fcm oauth body: {e}")))?;
        let expires_at = now
            + if parsed.expires_in > 0 {
                parsed.expires_in
            } else {
                3600
            };
        *cached = Some(Cached {
            token: parsed.access_token.clone(),
            expires_at,
        });
        Ok(parsed.access_token)
    }

    async fn send_one(&self, access_token: &str, m: &Message) -> Ticket {
        let request = match self.build_message_request(access_token, m) {
            Ok(r) => r,
            Err(e) => {
                return Ticket {
                    error: "InvalidRequest".into(),
                    message: e.to_string(),
                    ..Ticket::default()
                };
            }
        };
        let response = match self.client.execute(request).await {
            Ok(r) => r,
            Err(e) => {
                return Ticket {
                    error: "TransportError".into(),
                    message: e.to_string(),
                    ..Ticket::default()
                };
            }
        };
        let status = response.status();
        let body: Value = response.json().await.unwrap_or(Value::Null);
        if status.is_success() {
            let id = body
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_owned();
            return Ticket {
                ok: true,
                id,
                ..Ticket::default()
            };
        }
        let code = body
            .pointer("/error/status")
            .and_then(Value::as_str)
            .unwrap_or_default();
        let message = body
            .pointer("/error/message")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned();
        let dead = status.as_u16() == 404 || code == "NOT_FOUND" || code == "UNREGISTERED";
        let error = if dead {
            ERROR_DEVICE_NOT_REGISTERED.to_owned()
        } else if code.is_empty() {
            format!("HTTP{status}")
        } else {
            code.to_owned()
        };
        Ticket {
            error,
            message,
            ..Ticket::default()
        }
    }
}

impl Sender for FcmSender {
    fn send<'a>(&'a self, msgs: &'a [Message]) -> BoxFuture<'a, Result<Vec<Ticket>, PushError>> {
        Box::pin(async move {
            let access_token = self.access_token().await?;
            let mut tickets = Vec::with_capacity(msgs.len());
            for m in msgs {
                tickets.push(self.send_one(&access_token, m).await);
            }
            Ok(tickets)
        })
    }
}
