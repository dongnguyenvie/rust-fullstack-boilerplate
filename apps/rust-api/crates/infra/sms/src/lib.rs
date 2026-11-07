//! `rb_infra_sms`: SMS sender trait for phone sign-in with a twilio driver, a stub (log) driver and
//! the email-sandbox driver, each behind a cargo feature (RB-1 Design; Go `component/sms`).
//! Nothing is sent by building a request.

#[cfg(feature = "email-sandbox")]
mod email;
#[cfg(feature = "stub")]
mod stub;
#[cfg(feature = "twilio")]
mod twilio;

use std::future::Future;
use std::pin::Pin;

#[cfg(feature = "email-sandbox")]
pub use email::{EmailSandboxSender, allowed_smtp_host};
#[cfg(feature = "stub")]
pub use stub::StubSender;
#[cfg(feature = "twilio")]
pub use twilio::{TwilioOptions, TwilioSender};

/// Boxed future returned by the object-safe async traits of the infra crates.
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Errors of the SMS component.
#[derive(Debug, thiserror::Error)]
pub enum SmsError {
    /// The provider refused or the call failed.
    #[error("sms send: {0}")]
    Send(String),
    /// The driver is refused by the environment (ENG-576).
    #[error("sms driver `{0}` is refused in production")]
    RefusedInProduction(&'static str),
    /// The SMTP host of the email sandbox is not a catch-all (ENG-576).
    #[error("sms email sandbox needs a catch-all SMTP host, got `{0}`")]
    SandboxHost(String),
}

/// Sends one SMS to an E.164 number.
pub trait Sender: Send + Sync {
    fn send<'a>(&'a self, to: &'a str, body: &'a str) -> BoxFuture<'a, Result<(), SmsError>>;
}

/// ENG-576: `stub` and `email` are demo drivers; production refuses them.
pub fn ensure_allowed(provider: &'static str, production: bool) -> Result<(), SmsError> {
    if production && matches!(provider, "stub" | "email") {
        return Err(SmsError::RefusedInProduction(provider));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: production refuses stub and email providers"]
    fn production_refuses_demo_drivers() {}

    #[test]
    #[ignore = "test ticket: email sandbox address is <digits>@<domain>, default domain phone.test"]
    fn sandbox_address() {}

    #[test]
    #[ignore = "test ticket: twilio request carries To, From and Body as a form with basic auth"]
    fn twilio_builds_request() {}
}
