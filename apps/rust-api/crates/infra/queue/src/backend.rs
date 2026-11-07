//! The driver seam and the logic every driver shares: dispatch, retries, dead letters and
//! schedule ticks.

use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use tokio::sync::watch;

use crate::job::{Envelope, HandlerOptions, JobError};
use crate::registry::{JobRegistry, ScheduleEntry};
use crate::{BoxFuture, QueueError, WorkerConfig};

/// How an enqueue dedupes on its id.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Dedupe {
    /// Always store (a fresh id, or a retry of a job that still holds its id).
    None,
    /// No-op while a job with the id waits, is delayed, retries or runs.
    WhileActive,
    /// No-op when the id was ever stored (schedule ticks).
    Ever,
}

/// One storage driver. apalis types stay behind this seam.
pub(crate) trait Backend: Send + Sync + 'static {
    fn name(&self) -> &'static str;

    /// Stores `env` to run at `run_at` (now when `None`); returns `env.id`.
    fn push(
        &self,
        env: Envelope,
        run_at: Option<DateTime<Utc>>,
        dedupe: Dedupe,
    ) -> BoxFuture<'_, Result<String, QueueError>>;

    /// Removes waiting jobs with this id.
    fn cancel<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), QueueError>>;

    /// Claims a schedule tick for this process; false = another process has it.
    fn claim_tick<'a>(
        &'a self,
        schedule_id: &'a str,
        tick: i64,
    ) -> BoxFuture<'a, Result<bool, QueueError>>;

    /// Called before a run; false = the job was cancelled, skip it.
    fn begin<'a>(&'a self, env: &'a Envelope) -> BoxFuture<'a, Result<bool, QueueError>>;

    /// Called when a job is finished for good (done, dead, cancelled): frees its dedupe id.
    fn release<'a>(&'a self, env: &'a Envelope) -> BoxFuture<'a, Result<(), QueueError>>;

    /// Builds the consumer loop: pulls jobs into `dispatcher` with `cfg.concurrency` until `stop`
    /// turns true, then waits for running ones within `cfg.shutdown_timeout`.
    fn run(
        &self,
        dispatcher: Arc<Dispatcher>,
        cfg: WorkerConfig,
        stop: watch::Receiver<bool>,
    ) -> Result<BoxFuture<'static, Result<(), QueueError>>, QueueError>;
}

/// Runs one delivered job through its handler and applies the outcome.
pub(crate) struct Dispatcher {
    registry: JobRegistry,
    backend: Arc<dyn Backend>,
}

/// Retry budget of a job whose name this process does not handle: a worker ahead of this one
/// may handle it later (the Go `unknownMaxRetry`).
const UNKNOWN_MAX_ATTEMPTS: u32 = 25;

impl Dispatcher {
    pub fn new(registry: JobRegistry, backend: Arc<dyn Backend>) -> Self {
        Self { registry, backend }
    }

    /// Never fails: every outcome is applied and logged here, so the driver always acks.
    pub async fn dispatch(&self, env: Envelope) {
        match self.backend.begin(&env).await {
            Ok(true) => {}
            Ok(false) => {
                tracing::debug!(job = %env.name, id = %env.id, "queue: cancelled job skipped");
                self.release(&env).await;
                return;
            }
            Err(e) => {
                tracing::warn!(job = %env.name, id = %env.id, error = %e, "queue: begin failed; running anyway")
            }
        }

        let (outcome, opts) = match self.registry.get(&env.name) {
            Some(reg) => {
                let opts = reg.opts;
                let fut = (reg.handler)(env.job());
                // A spawned task turns a panic into an error instead of killing the worker.
                let run = tokio::spawn(tokio::time::timeout(opts.timeout, fut));
                let outcome = match run.await {
                    Ok(Ok(res)) => res,
                    Ok(Err(_)) => Err(JobError::retry(format!(
                        "timed out after {:?}",
                        opts.timeout
                    ))),
                    Err(e) => Err(JobError::retry(format!("handler panicked: {e}"))),
                };
                (outcome, opts)
            }
            None => (
                Err(JobError::retry("no handler registered in this process")),
                HandlerOptions::default().attempts(UNKNOWN_MAX_ATTEMPTS),
            ),
        };

        let max = env.max_attempts.unwrap_or(opts.max_attempts).max(1);
        match outcome {
            Ok(()) => self.release(&env).await,
            Err(err) if err.is_permanent() || env.attempt >= max => {
                tracing::error!(
                    job = %env.name, id = %env.id, attempt = env.attempt, max_attempts = max,
                    error = %err, "queue: job dead"
                );
                self.release(&env).await;
            }
            Err(err) => {
                let delay = opts.retry_delay(env.attempt);
                tracing::warn!(
                    job = %env.name, id = %env.id, attempt = env.attempt, max_attempts = max,
                    retry_in = ?delay, error = %err, "queue: job failed; retrying"
                );
                let mut next = env.clone();
                next.attempt += 1;
                let run_at = Utc::now() + chrono::Duration::from_std(delay).unwrap_or_default();
                if let Err(e) = self.backend.push(next, Some(run_at), Dedupe::None).await {
                    tracing::error!(job = %env.name, id = %env.id, error = %e, "queue: retry enqueue failed; job dead");
                    self.release(&env).await;
                }
            }
        }
    }

    async fn release(&self, env: &Envelope) {
        if let Err(e) = self.backend.release(env).await {
            tracing::warn!(job = %env.name, id = %env.id, error = %e, "queue: release failed");
        }
    }
}

/// Fires one schedule on its UTC ticks until `stop`: each tick is claimed through the driver and
/// enqueued under the id `schedule:<id>:<tick unix>`, so it runs once across processes (ENG-486).
pub(crate) async fn run_schedule(
    entry: ScheduleEntry,
    backend: Arc<dyn Backend>,
    mut stop: watch::Receiver<bool>,
) {
    loop {
        let Some(next) = entry.cron.upcoming(Utc).next() else {
            tracing::warn!(schedule = %entry.id, spec = %entry.spec, "queue: schedule has no next tick");
            return;
        };
        let wait = (next - Utc::now()).to_std().unwrap_or(Duration::ZERO);
        tokio::select! {
            () = tokio::time::sleep(wait) => {}
            _ = stop.wait_for(|s| *s) => return,
        }
        let tick = next.timestamp();
        match backend.claim_tick(&entry.id, tick).await {
            Ok(true) => {
                let env = Envelope {
                    id: format!("schedule:{}:{tick}", entry.id),
                    name: entry.job.clone(),
                    payload: entry.payload.clone(),
                    attempt: 1,
                    max_attempts: None,
                    deduped: true,
                    enqueued_at: Utc::now(),
                };
                if let Err(e) = backend.push(env, None, Dedupe::Ever).await {
                    tracing::error!(schedule = %entry.id, tick, error = %e, "queue: schedule enqueue failed");
                }
            }
            Ok(false) => {}
            Err(e) => {
                tracing::error!(schedule = %entry.id, tick, error = %e, "queue: schedule tick claim failed")
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: Retry re-enqueues with attempt + 1 at the backoff; Permanent and the last attempt release and log dead"]
    fn dispatch_applies_outcomes() {}

    #[test]
    #[ignore = "test ticket: a handler past its timeout or panicking is a retryable failure"]
    fn dispatch_timeout_and_panic_retry() {}

    #[test]
    #[ignore = "test ticket: two processes on one tick enqueue it once (redis and postgres drivers)"]
    fn schedule_tick_fires_once_across_processes() {}
}
