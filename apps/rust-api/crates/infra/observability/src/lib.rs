//! `rb_infra_observability`: logs, error tracking and product analytics, Go
//! `component/observability` (RB-1 Design, *Libraries*).
//!
//! - [`logging`]: `tracing-subscriber`, JSON in production and pretty elsewhere, level from
//!   `LOG_LEVEL` (`RUST_LOG` directives win when set).
//! - [`sentry_setup`]: Sentry, off without a DSN, with the `sentry-tower` layers for HTTP.
//! - [`analytics`]: the [`Analytics`] trait, a no-op driver and PostHog over `reqwest`.
//!
//! Not ported: OpenTelemetry/OTLP export (`OTEL_EXPORTER_OTLP_ENDPOINT`). No OTel crate is pinned
//! in the RB-1 plan; spans exist through `tracing` and reach Sentry only.

pub mod analytics;
pub mod logging;
pub mod sentry_setup;

pub use analytics::{Analytics, NoopAnalytics, PostHog, PostHogOptions};
pub use logging::{LogFormat, LogOptions, init_logging};
pub use sentry_setup::{
    NewSentryLayer, SentryGuard, SentryHttpLayer, SentryOptions, capture_error, init_sentry,
};

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: LOG_LEVEL maps debug/info/warn/error, an unknown level is info; production logs one JSON object per line"]
    fn logging_level_and_format() {}

    #[test]
    #[ignore = "test ticket: sentry off without a DSN; the default trace rate is 0.1 in production and 1 elsewhere"]
    fn sentry_defaults() {}

    #[test]
    #[ignore = "test ticket (integration, mock HTTP): PostHog batches events to /batch/ and close() flushes the rest"]
    fn posthog_batches_and_flushes() {}

    #[test]
    #[ignore = "test ticket: capture never blocks and drops with a warning when the queue is full"]
    fn posthog_capture_does_not_block() {}
}
