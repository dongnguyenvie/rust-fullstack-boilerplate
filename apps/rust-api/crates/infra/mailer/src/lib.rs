//! `rb_infra_mailer`: the mailer trait with an SMTP driver (feature `smtp`, lettre) and a log
//! driver, plus the renderer of the templates exported by `pnpm --filter @repo/email export:rust`
//! (RB-1 Design; Go `component/mailer`).

mod log;
mod message;
mod render;
#[cfg(feature = "smtp")]
mod smtp;

use std::future::Future;
use std::pin::Pin;

pub use log::LogMailer;
pub use message::Message;
pub use render::{Data, Rendered, Renderer, TemplatedMailer};
#[cfg(feature = "smtp")]
pub use smtp::{SmtpMailer, SmtpOptions};

/// Boxed future returned by the object-safe async traits of the infra crates.
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Errors of the mailer component.
#[derive(Debug, thiserror::Error)]
pub enum MailError {
    /// The export folder holds no templates: run `pnpm --filter @repo/email export:rust`
    /// (Go's `ErrNotGenerated`).
    #[error("mail templates not generated: run `pnpm --filter @repo/email export:rust`")]
    NotGenerated,
    /// No template has that name.
    #[error("unknown mail template: {0}")]
    UnknownTemplate(String),
    /// A template file could not be read.
    #[error("mail template file {file}: {source}")]
    TemplateFile {
        file: String,
        #[source]
        source: std::io::Error,
    },
    /// The mail could not be built (bad address, ...).
    #[error("mail build: {0}")]
    Build(String),
    /// The transport refused or failed.
    #[error("mail send: {0}")]
    Send(String),
    /// The driver is refused by the environment (ENG-576).
    #[error("mailer driver `{0}` is refused in production")]
    RefusedInProduction(&'static str),
}

/// Sends messages.
pub trait Mailer: Send + Sync {
    /// Sends one message.
    fn send<'a>(&'a self, message: &'a Message) -> BoxFuture<'a, Result<(), MailError>>;
}

/// ENG-576: the log driver only logs, so production refuses it.
pub fn ensure_allowed(driver: &'static str, production: bool) -> Result<(), MailError> {
    if production && driver == "log" {
        return Err(MailError::RefusedInProduction(driver));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: render every exported template for en and vi with and without optional props"]
    fn renders_exported_templates() {}

    #[test]
    #[ignore = "test ticket: missing export fails with NotGenerated, unknown name with UnknownTemplate"]
    fn missing_export_errors() {}

    #[test]
    #[ignore = "test ticket: smtp request carries from, to, reply-to, headers and both bodies"]
    fn smtp_builds_multipart_message() {}
}
