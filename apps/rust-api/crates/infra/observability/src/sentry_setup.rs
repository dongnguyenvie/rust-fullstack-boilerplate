//! Error tracking: Sentry, off without a DSN (Go `SetupSentry`, `CaptureError`).

use std::time::Duration;

/// The `SENTRY_*` settings.
#[derive(Debug, Clone, Default)]
pub struct SentryOptions {
    /// Empty = Sentry off.
    pub dsn: String,
    pub environment: Option<String>,
    pub release: Option<String>,
    /// `None` = 0.1 in production, 1 elsewhere.
    pub traces_sample_rate: Option<f32>,
    pub production: bool,
}

/// Flushes pending events when dropped (hold it in `main` until shutdown).
pub struct SentryGuard(Option<sentry::ClientInitGuard>);

impl std::fmt::Debug for SentryGuard {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("SentryGuard")
            .field("enabled", &self.0.is_some())
            .finish()
    }
}

impl SentryGuard {
    /// Whether a DSN was set.
    pub fn enabled(&self) -> bool {
        self.0.is_some()
    }
}

/// Initialises Sentry (panic capture on, 2 s flush at drop); without a DSN it does nothing.
/// Call before the Tokio runtime starts its threads when possible (Sentry docs).
pub fn init_sentry(o: &SentryOptions) -> Result<SentryGuard, String> {
    if o.dsn.is_empty() {
        return Ok(SentryGuard(None));
    }
    // `ClientOptions::dsn` panics on a bad value; refuse it as an error instead.
    o.dsn
        .parse::<sentry::types::Dsn>()
        .map_err(|e| format!("SENTRY_DSN: {e}"))?;
    let rate = o
        .traces_sample_rate
        .unwrap_or(if o.production { 0.1 } else { 1.0 });
    let mut opts = sentry::ClientOptions::new()
        .dsn(&o.dsn)
        .traces_sample_rate(rate)
        .shutdown_timeout(Duration::from_secs(2));
    if let Some(env) = &o.environment {
        opts = opts.environment(env.clone());
    }
    if let Some(release) = &o.release {
        opts = opts.release(release.clone());
    }
    let guard = sentry::init(opts);
    Ok(SentryGuard(Some(guard)))
}

/// Reports `err` to Sentry (a no-op when Sentry is off).
pub fn capture_error(err: &(dyn std::error::Error + 'static)) {
    sentry::capture_error(err);
}

/// The `sentry-tower` layers for the axum router: a Hub per request (`NewSentryLayer`) and the
/// HTTP request data / transaction (`SentryHttpLayer`).
///
/// ```ignore
/// let router = router
///     .layer(SentryHttpLayer::new().enable_transaction())
///     .layer(NewSentryLayer::<axum::http::Request<axum::body::Body>>::new_from_top());
/// ```
pub use sentry_tower::{NewSentryLayer, SentryHttpLayer};
