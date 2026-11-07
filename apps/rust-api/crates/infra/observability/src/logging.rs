//! Logs: `tracing-subscriber` to stdout (Go `NewLogger`: JSON handler at `LOG_LEVEL`).

use tracing_subscriber::EnvFilter;
use tracing_subscriber::fmt;
use tracing_subscriber::layer::SubscriberExt as _;
use tracing_subscriber::util::SubscriberInitExt as _;

/// Output format.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogFormat {
    /// One JSON object per line (production).
    Json,
    /// Human readable (development).
    Pretty,
}

/// What `LOG_LEVEL` and the environment ask for.
#[derive(Debug, Clone)]
pub struct LogOptions {
    /// `debug`, `info`, `warn` or `error`; anything else is `info`, as Go.
    pub level: String,
    pub format: LogFormat,
}

impl LogOptions {
    /// JSON when `production`, pretty otherwise.
    pub fn for_env(level: &str, production: bool) -> Self {
        Self {
            level: level.to_owned(),
            format: if production {
                LogFormat::Json
            } else {
                LogFormat::Pretty
            },
        }
    }
}

fn level_directive(level: &str) -> &'static str {
    match level.to_ascii_lowercase().as_str() {
        "debug" => "debug",
        "warn" => "warn",
        "error" => "error",
        _ => "info",
    }
}

/// Installs the global subscriber. `RUST_LOG`, when set, replaces the level.
/// Fails when a subscriber is already installed.
pub fn init_logging(o: &LogOptions) -> Result<(), String> {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new(level_directive(&o.level)));
    let registry = tracing_subscriber::registry().with(filter);
    match o.format {
        LogFormat::Json => registry
            .with(
                fmt::layer()
                    .json()
                    .flatten_event(true)
                    .with_current_span(true)
                    .with_span_list(false),
            )
            .try_init(),
        LogFormat::Pretty => registry.with(fmt::layer().pretty()).try_init(),
    }
    .map_err(|e| e.to_string())
}
