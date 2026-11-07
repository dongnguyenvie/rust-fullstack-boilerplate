//! The process role and the deploy refusals (ENG-488, ENG-584, Go `checkDeploy` and the
//! `--worker` flag of `cmd/api`).
//!
//! - `DEPLOY_MODE=single`: one `rb_bin_api` process with the workers on (the default).
//! - `DEPLOY_MODE=cluster`: any number of `rb_bin_api --worker=false` plus `rb_bin_worker`
//!   processes on the redis drivers (`rb_kernel_config` refuses cluster on memory drivers or
//!   without `REDIS_URL`).
//! - Workers off with `QUEUE_DRIVER=memory` refuses to boot whatever the mode: nothing would run
//!   the jobs.

use rb_kernel_config::Config;

use crate::AppRunError;

/// What this process runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Role {
    /// Serves the HTTP API.
    pub http: bool,
    /// Runs the queue workers, the events relay and the schedules.
    pub worker: bool,
}

impl Role {
    /// `rb_bin_api`: HTTP, and the workers when `worker`.
    pub fn api(worker: bool) -> Self {
        Self { http: true, worker }
    }

    /// `rb_bin_worker`: the workers, no HTTP.
    pub fn worker() -> Self {
        Self {
            http: false,
            worker: true,
        }
    }
}

/// Reads `--worker`, `--worker=true` or `--worker=false` (also `1` / `0`, `on` / `off`) from
/// `args` (without the program name); `default` (JOBS_WORKERS) when absent. Refuses any other
/// argument.
pub fn worker_flag(
    args: impl IntoIterator<Item = String>,
    default: bool,
) -> Result<bool, AppRunError> {
    let mut worker = default;
    for arg in args {
        let value = match arg.as_str() {
            "--worker" => "true",
            a => match a.strip_prefix("--worker=") {
                Some(v) => v,
                None => {
                    return Err(AppRunError::Build(format!(
                        "unknown argument {a:?} (usage: rb_bin_api [--worker[=true|false]])"
                    )));
                }
            },
        };
        worker = match value.to_ascii_lowercase().as_str() {
            "true" | "1" | "on" => true,
            "false" | "0" | "off" => false,
            other => {
                return Err(AppRunError::Build(format!(
                    "--worker={other}: want true or false"
                )));
            }
        };
    }
    Ok(worker)
}

/// The refusals and warnings of ENG-488 for a process whose workers are `workers`.
pub fn check_deploy(cfg: &Config, workers: bool) -> Result<(), AppRunError> {
    cfg.check_workers(workers)?;
    if cfg.warn_single_replica() {
        tracing::warn!(
            cache = ?cfg.drivers.cache,
            pubsub = ?cfg.drivers.pubsub,
            queue = ?cfg.drivers.queue,
            "DEPLOY_MODE=single in production: run exactly one replica (memory drivers are per process); scale with DEPLOY_MODE=cluster"
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: worker_flag reads --worker, --worker=false, defaults to JOBS_WORKERS, refuses other args"]
    fn worker_flag_parses() {}

    #[test]
    #[ignore = "test ticket: check_deploy refuses --worker=false with QUEUE_DRIVER=memory"]
    fn workers_off_memory_refused() {}

    #[test]
    #[ignore = "test ticket: check_deploy warns once for DEPLOY_MODE=single in production"]
    fn single_in_production_warns() {}
}
