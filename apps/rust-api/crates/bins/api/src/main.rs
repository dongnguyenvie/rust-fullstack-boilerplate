//! `rb_bin_api`: the HTTP process (ENG-584, ENG-599). It reads the config, builds the router of
//! `rb_kernel_http` and serves until SIGTERM / Ctrl-C with the ENG-575 shutdown steps.
//!
//! Until the wiring phase (RB-1.15) the module list is empty and `/readyz` has no dependency
//! check: `rb_app` then builds `Deps`, the module routers, the database and cache pings, the
//! workers of `DEPLOY_MODE=single` and the later shutdown steps (hub, queue, components).

use anyhow::Context;
use rb_kernel_config::Config;
use rb_kernel_http::{HttpSettings, ModuleRouter, Readiness, ShutdownBudget};
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let cfg = Config::load().map_err(|e| anyhow::anyhow!("config:\n{e}"))?;
    init_tracing(&cfg.observability.log_level);

    let settings = HttpSettings::from_config(&cfg);
    let readiness = Readiness::new(Vec::new());
    let modules: Vec<ModuleRouter> = Vec::new();
    let (app, _doc) = rb_kernel_http::build(&settings, modules, &readiness);

    let listener = TcpListener::bind(("0.0.0.0", cfg.http.port))
        .await
        .with_context(|| format!("http: bind port {}", cfg.http.port))?;
    tracing::info!(port = cfg.http.port, "http listening");

    let started = tokio::time::Instant::now();
    rb_kernel_http::serve(
        listener,
        app,
        readiness,
        ShutdownBudget::from_config(&cfg),
        rb_kernel_http::shutdown_signal(),
    )
    .await
    .context("http")?;
    tracing::info!(
        took_ms = started.elapsed().as_millis() as u64,
        "shutdown done"
    );
    Ok(())
}

/// JSON lines at `LOG_LEVEL` (`RUST_LOG` wins when set). The observability component
/// (`rb_infra_observability`) replaces this with its tracing, Sentry and OTLP setup.
fn init_tracing(level: &str) {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new(level));
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(filter)
        .init();
}
