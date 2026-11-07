//! `rb_infra_queue`: background jobs on apalis 0.7 behind our own types (ENG-587, ENG-588).
//!
//! Modules see [`Queue`] (enqueue, cancel), [`JobRegistry`] (handlers and schedules), [`Job`],
//! [`JobError`], [`HandlerOptions`] and [`EnqueueOptions`]; no apalis type is public, so a
//! library swap touches this crate only (ENG-597).
//!
//! - Jobs are named `<lane>.<job-kebab>` (ENG-102) and carry a JSON payload (ENG-483).
//! - An enqueue takes a delay, a dedupe id and max attempts (ENG-484).
//! - A handler answers `Ok`, [`JobError::Retry`] (exponential backoff until the attempts are
//!   spent) or [`JobError::Permanent`] (no retry); the last failure is logged at ERROR (ENG-485).
//! - Schedules are 5-field cron specs in UTC that fire once per tick across processes (ENG-486).
//! - [`QueueService::start`] runs the workers (concurrency from [`WorkerConfig`]) and the
//!   schedules; [`Workers::shutdown`] stops taking jobs and waits for running ones within the
//!   budget (ENG-575).
//!
//! Drivers (`QUEUE_DRIVER`): `postgres` (apalis-sql, feature `postgres`), `redis` (apalis-redis,
//! feature `redis`) and `memory` (in-process, for tests and single-process dev).
//!
//! Retries, dead letters, dedupe and tick claims are done by this wrapper the same way on every
//! driver: apalis delivers and stores, the wrapper decides. A failed attempt re-enqueues the job
//! (same id, attempt + 1) at its backoff and acknowledges the apalis task; apalis never retries.
//!
//! # Example
//!
//! ```no_run
//! use std::time::Duration;
//! use rb_infra_queue::{
//!     EnqueueOptions, HandlerOptions, JobError, JobRegistry, Queue, QueueExt, QueueService,
//!     WorkerConfig,
//! };
//! use serde::{Deserialize, Serialize};
//!
//! #[derive(Serialize, Deserialize)]
//! struct SendDigest {
//!     member_id: String,
//! }
//!
//! # async fn demo() -> Result<(), rb_infra_queue::QueueError> {
//! let queue = QueueService::memory();
//!
//! // A module's `jobs(&mut JobRegistry)`.
//! let mut registry = JobRegistry::new();
//! registry.register_typed(
//!     "notifications.send-digest",
//!     HandlerOptions::default().attempts(5).backoff(Duration::from_secs(10)),
//!     |payload: SendDigest, _job| async move {
//!         if payload.member_id.is_empty() {
//!             return Err(JobError::permanent("no member"));
//!         }
//!         Ok(())
//!     },
//! )?;
//! registry.schedule(
//!     "notifications.daily-digest",
//!     "0 8 * * *",
//!     "notifications.send-digest",
//!     &SendDigest { member_id: "all".into() },
//! )?;
//!
//! // The worker role (`rb_app`).
//! let workers = queue.start(registry, WorkerConfig::default())?;
//!
//! // A use case: a second enqueue with the same dedupe id while the first waits is a no-op.
//! let id = queue
//!     .enqueue_json(
//!         "notifications.send-digest",
//!         &SendDigest { member_id: "m1".into() },
//!         EnqueueOptions::new()
//!             .dedupe_id("notifications:send-digest:m1")
//!             .delay(Duration::from_secs(60)),
//!     )
//!     .await?;
//! queue.cancel(&id).await?;
//!
//! workers.shutdown().await;
//! # Ok(())
//! # }
//! ```

mod backend;
mod drivers;
mod job;
mod registry;

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

use chrono::Utc;
use serde::Serialize;
use tokio::sync::watch;
use tokio::task::JoinHandle;

use backend::{Backend, Dedupe, Dispatcher};
pub use job::{
    EnqueueOptions, HandlerOptions, Job, JobError, JobResult, MAX_BACKOFF, validate_name,
};
pub use registry::JobRegistry;

#[cfg(feature = "postgres")]
pub use drivers::postgres::PostgresOptions;
#[cfg(feature = "redis")]
pub use drivers::redis::RedisOptions;

/// A boxed `Send` future: the object-safe async of the component traits (ENG-587).
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Errors of the queue component; converted into `AppError` at the `app` boundary (ENG-585).
#[derive(Debug, thiserror::Error)]
pub enum QueueError {
    #[error("queue: invalid job name {0:?} (want <lane>.<job-kebab>)")]
    InvalidName(String),
    #[error("queue: a handler is already registered for {0}")]
    DuplicateHandler(String),
    #[error("queue: no handler registered for {0}")]
    MissingHandler(String),
    #[error("queue: schedule {id}: {reason}")]
    InvalidSchedule { id: String, reason: String },
    #[error("queue: payload: {0}")]
    Payload(String),
    #[error("queue: workers already started")]
    AlreadyStarted,
    #[error("queue: closed")]
    Closed,
    #[error("queue: backend: {0}")]
    Backend(String),
}

/// What modules receive in `Deps` (as `Arc<dyn Queue>`): enqueue and cancel.
pub trait Queue: Send + Sync {
    /// Enqueues `name` with `payload`; returns the job id (the dedupe id when one is given).
    fn enqueue<'a>(
        &'a self,
        name: &'a str,
        payload: serde_json::Value,
        opts: EnqueueOptions,
    ) -> BoxFuture<'a, Result<String, QueueError>>;

    /// Removes a waiting or delayed job by id; a running or unknown job is left alone.
    fn cancel<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), QueueError>>;
}

/// Typed helpers over any [`Queue`].
pub trait QueueExt: Queue {
    /// Serializes `payload` and enqueues it.
    fn enqueue_json<'a, P: Serialize + ?Sized>(
        &'a self,
        name: &'a str,
        payload: &P,
        opts: EnqueueOptions,
    ) -> BoxFuture<'a, Result<String, QueueError>> {
        match serde_json::to_value(payload) {
            Ok(v) => self.enqueue(name, v, opts),
            Err(e) => Box::pin(std::future::ready(Err(QueueError::Payload(e.to_string())))),
        }
    }
}

impl<Q: Queue + ?Sized> QueueExt for Q {}

/// The driver chosen by `QUEUE_DRIVER`; `rb_app` builds it from config.
#[derive(Debug, Clone)]
pub enum QueueDriver {
    Memory,
    #[cfg(feature = "postgres")]
    Postgres(PostgresOptions),
    #[cfg(feature = "redis")]
    Redis(RedisOptions),
}

/// Worker settings of one process.
#[derive(Debug, Clone, Copy)]
pub struct WorkerConfig {
    /// Jobs this process runs at once (default 4, as Go).
    pub concurrency: usize,
    /// How long [`Workers::shutdown`] waits for running jobs before it cancels them
    /// (`SHUTDOWN_TIMEOUT_MS`).
    pub shutdown_timeout: Duration,
}

impl Default for WorkerConfig {
    fn default() -> Self {
        Self {
            concurrency: 4,
            shutdown_timeout: Duration::from_secs(15),
        }
    }
}

/// The queue component: a [`Queue`] plus the worker role.
#[derive(Clone)]
pub struct QueueService {
    backend: Arc<dyn Backend>,
}

impl std::fmt::Debug for QueueService {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("QueueService")
            .field("driver", &self.backend.name())
            .finish()
    }
}

impl QueueService {
    /// In-process driver: jobs live in memory and are lost with the process.
    pub fn memory() -> Self {
        Self {
            backend: Arc::new(drivers::memory::MemoryBackend::new()),
        }
    }

    /// Connects the driver. Postgres expects the apalis tables to exist (created by a goose
    /// migration, ENG-593); redis needs `REDIS_URL`.
    pub async fn connect(driver: QueueDriver) -> Result<Self, QueueError> {
        let backend: Arc<dyn Backend> = match driver {
            QueueDriver::Memory => Arc::new(drivers::memory::MemoryBackend::new()),
            #[cfg(feature = "postgres")]
            QueueDriver::Postgres(o) => {
                Arc::new(drivers::postgres::PostgresBackend::connect(o).await?)
            }
            #[cfg(feature = "redis")]
            QueueDriver::Redis(o) => Arc::new(drivers::redis::RedisBackend::connect(o).await?),
        };
        Ok(Self { backend })
    }

    /// Runs the handlers and schedules of `registry` in this process (the worker role, ENG-584).
    /// Fails when a declared name or a schedule has no handler (and, on the memory driver, when
    /// already started).
    pub fn start(&self, registry: JobRegistry, cfg: WorkerConfig) -> Result<Workers, QueueError> {
        registry.check()?;
        let (stop_tx, stop_rx) = watch::channel(false);
        let schedules = registry.schedules.clone();
        let dispatcher = Arc::new(Dispatcher::new(registry, Arc::clone(&self.backend)));
        let mut tasks = Vec::with_capacity(schedules.len() + 1);
        let run = self
            .backend
            .run(Arc::clone(&dispatcher), cfg, stop_rx.clone())?;
        tasks.push(tokio::spawn(async move {
            if let Err(e) = run.await {
                tracing::error!(error = %e, "queue: workers stopped with an error");
            }
        }));
        for entry in schedules {
            tasks.push(tokio::spawn(backend::run_schedule(
                entry,
                Arc::clone(&self.backend),
                stop_rx.clone(),
            )));
        }
        Ok(Workers {
            stop: stop_tx,
            tasks,
            budget: cfg.shutdown_timeout,
        })
    }
}

impl Queue for QueueService {
    fn enqueue<'a>(
        &'a self,
        name: &'a str,
        payload: serde_json::Value,
        opts: EnqueueOptions,
    ) -> BoxFuture<'a, Result<String, QueueError>> {
        Box::pin(async move {
            validate_name(name)?;
            let (id, deduped) = match opts.dedupe_id {
                Some(id) if !id.is_empty() => (id, true),
                _ => (uuid::Uuid::now_v7().to_string(), false),
            };
            let env = job::Envelope {
                id,
                name: name.to_owned(),
                payload,
                attempt: 1,
                max_attempts: opts.max_attempts,
                deduped,
                enqueued_at: Utc::now(),
            };
            let run_at = opts
                .delay
                .and_then(|d| chrono::Duration::from_std(d).ok())
                .map(|d| Utc::now() + d);
            let dedupe = if deduped {
                Dedupe::WhileActive
            } else {
                Dedupe::None
            };
            self.backend.push(env, run_at, dedupe).await
        })
    }

    fn cancel<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), QueueError>> {
        self.backend.cancel(id)
    }
}

/// The running workers and schedules of [`QueueService::start`].
#[derive(Debug)]
pub struct Workers {
    stop: watch::Sender<bool>,
    tasks: Vec<JoinHandle<()>>,
    budget: Duration,
}

impl Workers {
    /// Stops the schedules and the intake, lets running jobs finish within the shutdown budget,
    /// then cancels what is left. Waiting and delayed jobs stay in Postgres / Redis for the next
    /// worker; the memory driver drops them.
    pub async fn shutdown(self) {
        let _ = self.stop.send(true);
        let aborts: Vec<_> = self.tasks.iter().map(JoinHandle::abort_handle).collect();
        // The drivers honour the budget themselves; the margin covers their last acks.
        let all = async {
            for t in self.tasks {
                let _ = t.await;
            }
        };
        if tokio::time::timeout(self.budget + Duration::from_secs(1), all)
            .await
            .is_err()
        {
            tracing::warn!("queue: shutdown budget spent; cancelling running jobs");
            aborts.iter().for_each(tokio::task::AbortHandle::abort);
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: enqueue with a dedupe id twice while waiting returns the same id and runs once"]
    fn enqueue_dedupes_while_active() {}

    #[test]
    #[ignore = "test ticket: enqueue after a deduped job finished runs it again"]
    fn enqueue_replaces_finished() {}

    #[test]
    #[ignore = "test ticket: cancel removes a delayed job; a running job is left alone"]
    fn cancel_waiting_only() {}

    #[test]
    #[ignore = "test ticket: shutdown waits for a running job within the budget, then cancels it"]
    fn shutdown_honours_budget() {}
}
