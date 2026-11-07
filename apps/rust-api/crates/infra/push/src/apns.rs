use a2::{
    Client, DefaultNotificationBuilder, Endpoint, ErrorReason, NotificationBuilder,
    NotificationOptions, Priority, client::ClientConfig,
};

use crate::{BoxFuture, ERROR_DEVICE_NOT_REGISTERED, Message, PushError, Sender, Ticket};

/// The APNs token credentials (`APNS_*`).
#[derive(Debug, Clone)]
pub struct ApnsOptions {
    /// PKCS8 PEM of the `.p8` key.
    pub private_key: String,
    pub key_id: String,
    pub team_id: String,
    /// Bundle id of the app.
    pub topic: String,
    /// Development servers.
    pub sandbox: bool,
}

/// APNs over a2; one client keeps the HTTP/2 connection alive.
pub struct ApnsSender {
    client: Client,
    topic: String,
}

impl ApnsSender {
    /// Builds the client; nothing is dialled until `send`.
    pub fn new(o: &ApnsOptions) -> Result<Self, PushError> {
        let endpoint = if o.sandbox {
            Endpoint::Sandbox
        } else {
            Endpoint::Production
        };
        let mut key = o.private_key.as_bytes();
        let client = Client::token(
            &mut key,
            o.key_id.clone(),
            o.team_id.clone(),
            ClientConfig::new(endpoint),
        )
        .map_err(|e| PushError::Config(format!("apns: {e}")))?;
        Ok(Self {
            client,
            topic: o.topic.clone(),
        })
    }

    async fn send_one(&self, m: &Message) -> Ticket {
        let mut builder = DefaultNotificationBuilder::new();
        if !m.title.is_empty() {
            builder = builder.set_title(&m.title);
        }
        if !m.body.is_empty() {
            builder = builder.set_body(&m.body);
        }
        if !m.sound.is_empty() {
            builder = builder.set_sound(&m.sound);
        }
        if let Some(badge) = m.badge {
            builder = builder.set_badge(badge);
        }
        let options = NotificationOptions {
            apns_topic: if self.topic.is_empty() {
                None
            } else {
                Some(self.topic.as_str())
            },
            apns_collapse_id: if m.collapse_id.is_empty() {
                None
            } else {
                a2::CollapseId::new(&m.collapse_id).ok()
            },
            apns_priority: Some(if m.priority == "normal" {
                Priority::Normal
            } else {
                Priority::High
            }),
            apns_expiration: m.ttl.map(|t| u64::from(t) + chrono_now()),
            ..Default::default()
        };
        let mut payload = builder.build(&m.to, options);
        if !m.data.is_empty() && payload.add_custom_data("data", &m.data).is_err() {
            return Ticket {
                error: "InvalidRequest".into(),
                message: "data is not serializable".into(),
                ..Ticket::default()
            };
        }
        match self.client.send(payload).await {
            Ok(r) => Ticket {
                ok: true,
                id: r.apns_id.unwrap_or_default(),
                ..Ticket::default()
            },
            Err(a2::Error::ResponseError(r)) => {
                let reason = r.error.map(|b| b.reason);
                let dead = matches!(
                    reason,
                    Some(
                        ErrorReason::Unregistered
                            | ErrorReason::BadDeviceToken
                            | ErrorReason::DeviceTokenNotForTopic
                    )
                );
                let error = if dead {
                    ERROR_DEVICE_NOT_REGISTERED.to_owned()
                } else {
                    reason.map_or_else(|| format!("HTTP{}", r.code), |x| format!("{x:?}"))
                };
                Ticket {
                    error,
                    ..Ticket::default()
                }
            }
            Err(e) => Ticket {
                error: "TransportError".into(),
                message: e.to_string(),
                ..Ticket::default()
            },
        }
    }
}

fn chrono_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

impl Sender for ApnsSender {
    fn send<'a>(&'a self, msgs: &'a [Message]) -> BoxFuture<'a, Result<Vec<Ticket>, PushError>> {
        Box::pin(async move {
            let mut tickets = Vec::with_capacity(msgs.len());
            for m in msgs {
                tickets.push(self.send_one(m).await);
            }
            Ok(tickets)
        })
    }
}
