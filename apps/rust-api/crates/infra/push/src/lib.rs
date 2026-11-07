//! `rb_infra_push`: push sender trait with an Expo driver (feature `expo`, reqwest, like Go
//! `component/push/expo`) and a log driver for offline runs and tests. Building a request sends
//! nothing.

#[cfg(feature = "expo")]
mod expo;
mod log;
mod message;

use std::future::Future;
use std::pin::Pin;

#[cfg(feature = "expo")]
pub use expo::ExpoSender;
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

    /// Fetches the delivery receipts of ticket ids; drivers without receipts return none.
    fn receipts<'a>(
        &'a self,
        _ids: &'a [String],
    ) -> BoxFuture<'a, Result<std::collections::HashMap<String, Receipt>, PushError>> {
        Box::pin(async { Ok(std::collections::HashMap::new()) })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: expo request carries bearer token only when set, omits empty fields, chunks of 100"]
    fn expo_builds_send_request() {}

    #[test]
    #[ignore = "test ticket: expo tickets map status ok, id, details.error DeviceNotRegistered, message"]
    fn expo_maps_tickets() {}

    #[test]
    #[ignore = "test ticket: expo receipts chunk ids by 1000 and map per-id status"]
    fn expo_maps_receipts() {}
}
