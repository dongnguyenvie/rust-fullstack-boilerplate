//! `rb_infra_push`: push sender trait with an FCM driver (feature `fcm`, reqwest + OAuth service
//! account), an APNs driver (feature `apns`, a2) and a log driver, chosen by config (RB-1 Design;
//! Go `component/push`). Building a request sends nothing.

#[cfg(feature = "apns")]
mod apns;
#[cfg(feature = "fcm")]
mod fcm;
mod log;
mod message;

use std::future::Future;
use std::pin::Pin;

#[cfg(feature = "apns")]
pub use apns::{ApnsOptions, ApnsSender};
#[cfg(feature = "fcm")]
pub use fcm::{FcmOptions, FcmSender};
pub use log::LogSender;
pub use message::{Message, Receipt, Ticket};

/// Boxed future returned by the object-safe async traits of the infra crates.
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// The ticket error of a dead token (the token must be disabled, NTF-10).
pub const ERROR_DEVICE_NOT_REGISTERED: &str = "DeviceNotRegistered";

/// Errors of the push component.
#[derive(Debug, thiserror::Error)]
pub enum PushError {
    /// The driver is not configured or its credentials are unusable.
    #[error("push config: {0}")]
    Config(String),
    /// The whole call failed (transport, auth); per-message failures are tickets.
    #[error("push send: {0}")]
    Send(String),
    /// The driver is refused by the environment (ENG-576).
    #[error("push driver `{0}` is refused in production")]
    RefusedInProduction(&'static str),
}

/// Delivers messages.
pub trait Sender: Send + Sync {
    /// Sends the messages; the tickets come back in the order sent.
    fn send<'a>(&'a self, msgs: &'a [Message]) -> BoxFuture<'a, Result<Vec<Ticket>, PushError>>;

    /// Fetches the delivery receipts of ticket ids; FCM and APNs answer per send, so they have none.
    fn receipts<'a>(
        &'a self,
        _ids: &'a [String],
    ) -> BoxFuture<'a, Result<std::collections::HashMap<String, Receipt>, PushError>> {
        Box::pin(async { Ok(std::collections::HashMap::new()) })
    }
}

/// The provider picked by config (`PUSH_PROVIDER`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Provider {
    Log,
    Fcm,
    Apns,
}

impl Provider {
    /// Parses the config value; empty means `log`.
    pub fn parse(s: &str) -> Result<Self, PushError> {
        match s.trim().to_lowercase().as_str() {
            "" | "log" => Ok(Self::Log),
            "fcm" => Ok(Self::Fcm),
            "apns" => Ok(Self::Apns),
            other => Err(PushError::Config(format!(
                "unknown PUSH_PROVIDER `{other}`"
            ))),
        }
    }

    /// ENG-576: the log driver delivers nothing, so production refuses it.
    pub fn ensure_allowed(self, production: bool) -> Result<(), PushError> {
        if production && self == Self::Log {
            return Err(PushError::RefusedInProduction("log"));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: fcm message request carries bearer token, token, notification and data"]
    fn fcm_builds_message_request() {}

    #[test]
    #[ignore = "test ticket: fcm oauth assertion is RS256 with scope firebase.messaging and one hour expiry"]
    fn fcm_builds_token_request() {}

    #[test]
    #[ignore = "test ticket: apns Unregistered and BadDeviceToken map to DeviceNotRegistered tickets"]
    fn apns_maps_dead_tokens() {}

    #[test]
    #[ignore = "test ticket: provider parse and production refusal of log"]
    fn provider_parse_and_refusal() {}
}
