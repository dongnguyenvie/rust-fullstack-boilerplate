//! [`run`]: one process, one shutdown (ENG-575, ENG-584; Go `internal/app/app.go`).
//!
//! Boot: the deploy refusals, the [`Runtime`], the modules, the job registry (every module's
//! jobs, schedules and listeners, then the outbox sweep), then the roles: the queue workers and
//! the events relay when `role.worker`, HTTP when `role.http`.
//!
//! Shutdown on SIGTERM / Ctrl-C, within `SHUTDOWN_TIMEOUT_MS`:
//! 1. `/readyz` answers 503 and HTTP keeps serving for `SHUTDOWN_DRAIN_MS` (HTTP role only);
//! 2. HTTP and the realtime hub close together, each within [`HTTP_SHARE`] of what is left;
//! 3. the queue workers finish their running jobs within [`QUEUE_SHARE`] of what is left, then the
//!    relay stops;
//! 4. the rest (analytics, pubsub, cache, database) closes by the deadline.

use std::sync::Arc;

use rb_infra_events::{RELAY_INTERVAL, Relay, register_sweep};
use rb_infra_queue::{JobRegistry, WorkerConfig};
use rb_kernel_config::Config;
use rb_kernel_http::server::HTTP_SHARE;
use rb_kernel_http::{HttpSettings, Readiness, ReadyCheck, ShutdownBudget, serve, shutdown_signal};
use tokio::sync::watch;
use tokio::time::Instant;

use crate::drivers::step;
use crate::ready::{CacheCheck, DbCheck};
use crate::{AppRunError, Role, Runtime, check_deploy, modules};

/// Share of what is left of the shutdown the queue workers get to finish running jobs (Go
/// `queueShare`).
pub const QUEUE_SHARE: f64 = 0.7;

/// Jobs one process runs at once (Go default).
const WORKER_CONCURRENCY: usize = 4;

/// Runs the process in `role` until SIGTERM / Ctrl-C, then shuts it down in the steps above.
pub async fn run(cfg: Config, role: Role) -> Result<(), AppRunError> {
    check_deploy(&cfg, role.worker)?;
    let budget = ShutdownBudget::from_config(&cfg);
    let rt = Runtime::build(cfg).await?;
    let mods = modules::build(&rt.deps);
    tracing::info!(
        modules = mods.len(),
        http = role.http,
        worker = role.worker,
        "boot"
    );

    // Every process routes the listeners on the outbox; only the worker role runs them.
    let mut registry = JobRegistry::new();
    for m in &mods {
        m.jobs(&mut registry, &*rt.outbox)?;
    }
    register_sweep(
        &mut registry,
        Arc::clone(&rt.outbox),
        Arc::clone(&rt.deps.clock),
    )?;

    let (stop_tx, stop_rx) = watch::channel(false);
    tokio::spawn(async move {
        shutdown_signal().await;
        let _ = stop_tx.send(true);
    });

    let worker = if role.worker {
        let after_http = budget
            .timeout
            .saturating_sub(budget.drain)
            .mul_f64(1.0 - HTTP_SHARE);
        let workers = rt.queue.start(
            registry,
            WorkerConfig {
                concurrency: WORKER_CONCURRENCY,
                shutdown_timeout: after_http.mul_f64(QUEUE_SHARE),
            },
        )?;
        let relay = Relay::new(Arc::clone(&rt.outbox), RELAY_INTERVAL).start();
        tracing::info!("workers, schedules and events relay running");
        Some((workers, relay))
    } else {
        drop(registry);
        None
    };

    let hub = Arc::clone(&rt.deps.hub);
    let mut failure = None;
    let deadline = if role.http {
        let settings = HttpSettings::from_config(&rt.deps.config);
        let checks: Vec<Arc<dyn ReadyCheck>> = vec![
            Arc::new(DbCheck(rt.deps.db.clone())),
            Arc::new(CacheCheck(Arc::clone(&rt.deps.cache))),
        ];
        let readiness = Readiness::new(checks);
        let routers = mods.iter().map(|m| m.router()).collect();
        let (app, _doc) = rb_kernel_http::build(&settings, routers, &readiness);
        let port = rt.deps.config.http.port;
        match tokio::net::TcpListener::bind(("0.0.0.0", port)).await {
            Ok(listener) => {
                tracing::info!(port, "listening");
                // The hub closes alongside HTTP once the drain ends, within the same share.
                let hub_rx = stop_rx.clone();
                let hub_task = tokio::spawn(async move {
                    stopped(hub_rx).await;
                    tokio::time::sleep(budget.drain).await;
                    let share = budget
                        .timeout
                        .saturating_sub(budget.drain)
                        .mul_f64(HTTP_SHARE);
                    if let Err(e) = hub.close(share).await {
                        tracing::warn!(err = %e, "realtime hub close");
                    }
                });
                match serve(listener, app, readiness, budget, stopped(stop_rx.clone())).await {
                    Ok(deadline) => {
                        let _ = tokio::time::timeout_at(deadline, hub_task).await;
                        deadline
                    }
                    Err(e) => {
                        hub_task.abort();
                        failure = Some(AppRunError::Http(e));
                        Instant::now() + budget.timeout
                    }
                }
            }
            Err(e) => {
                failure = Some(AppRunError::Http(e));
                Instant::now() + budget.timeout
            }
        }
    } else {
        stopped(stop_rx).await;
        tracing::info!("shutting down");
        let deadline = Instant::now() + budget.timeout;
        step("realtime", deadline, async {
            hub.close(budget.timeout.mul_f64(HTTP_SHARE))
                .await
                .map_err(|e| e.to_string())
        })
        .await;
        deadline
    };

    if let Some((workers, relay)) = worker {
        let left = deadline.saturating_duration_since(Instant::now());
        let queue_deadline = Instant::now() + left.mul_f64(QUEUE_SHARE);
        step("queue", queue_deadline, async {
            workers.shutdown().await;
            Ok::<(), String>(())
        })
        .await;
        relay
            .shutdown(deadline.saturating_duration_since(Instant::now()))
            .await;
    }
    drop(mods);
    rt.close(deadline).await;
    tracing::info!("stopped");
    failure.map_or(Ok(()), Err)
}

/// Resolves once the shutdown signal fired.
async fn stopped(mut rx: watch::Receiver<bool>) {
    let _ = rx.wait_for(|stop| *stop).await;
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: SIGTERM runs readiness stop, drain, http+hub, queue, rest within SHUTDOWN_TIMEOUT_MS"]
    fn shutdown_steps_in_order() {}

    #[test]
    #[ignore = "test ticket: rb_bin_api boots on memory drivers without a DB: /healthz 200, /readyz 503"]
    fn api_boots_without_db() {}

    #[test]
    #[ignore = "test ticket: worker role boots, idles and stops on the signal"]
    fn worker_boots_and_idles() {}
}
