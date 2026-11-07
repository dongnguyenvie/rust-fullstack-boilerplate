//! `rb_app`: the wiring of the Rust API (ENG-584, mirrors Go `internal/app`).
//!
//! - [`drivers`]: [`Runtime`], the [`Deps`](rb_kernel_platform::Deps) built from config with the
//!   driver of each component (`CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER`, `SMS_PROVIDER`,
//!   ENG-587), plus what the process owns and closes; [`Runtime::offline`] is the build of
//!   `rb_bin_cli openapi`: memory and log drivers, a lazy pool, nothing dialled.
//! - [`modules`]: the module list in dependency order, one registration file per module
//!   (`modules/<m>.rs`) and one line per module in the list (ENG-537).
//! - [`adapters`]: the adapters from a provider module's port to a consumer's trait (ENG-583).
//! - [`deploy`]: the process role (`--worker`, `DEPLOY_MODE`) and the refusals of ENG-488.
//! - [`run()`]: HTTP, the queue workers, the events relay and the schedules under one shutdown in
//!   the steps of ENG-575.
//! - [`document`]: the contract, built offline.
//! - [`seed()`]: every module's seeder, in module order.

pub mod adapters;
pub mod deploy;
pub mod drivers;
mod error;
pub mod modules;
mod observe;
mod ready;
mod run;

pub use deploy::{Role, check_deploy, worker_flag};
pub use drivers::Runtime;
pub use error::AppRunError;
pub use observe::{ObservabilityGuard, init_observability};
pub use run::run;

use rb_kernel_config::{Config, Vars};

/// The config of the offline commands: the defaults of `.env.example`, whatever the environment
/// says, so the contract never depends on the machine that prints it.
pub fn offline_config() -> Result<Config, AppRunError> {
    let none: [(&str, &str); 0] = [];
    Config::from_vars(&Vars::from_pairs(none)).map_err(|e| AppRunError::Build(e.to_string()))
}

/// The OpenAPI document of every module, built on the offline runtime: no database, no network
/// (`rb_bin_cli openapi`).
pub fn document() -> Result<utoipa::openapi::OpenApi, AppRunError> {
    let rt = Runtime::offline(offline_config()?)?;
    let routers = modules::build(&rt.deps)
        .iter()
        .map(|m| m.router())
        .collect();
    Ok(rb_kernel_http::router::document(routers))
}

/// Runs the seeder of every module in module order (`rb_bin_cli seed`). Needs the database.
pub async fn seed(cfg: Config) -> Result<(), AppRunError> {
    let rt = Runtime::build(cfg).await?;
    let mods = modules::build(&rt.deps);
    let mut result = Ok(());
    for m in &mods {
        tracing::info!(module = m.name(), "seed");
        if let Err(e) = m.seed().await {
            result = Err(AppRunError::Seed {
                module: m.name(),
                reason: e.to_string(),
            });
            break;
        }
    }
    drop(mods);
    rt.close(tokio::time::Instant::now() + std::time::Duration::from_secs(5))
        .await;
    result
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: document() builds without DATABASE_URL reachable and lists /healthz"]
    fn document_offline() {}

    #[test]
    #[ignore = "test ticket: offline_config ignores the process environment"]
    fn offline_config_ignores_env() {}
}
