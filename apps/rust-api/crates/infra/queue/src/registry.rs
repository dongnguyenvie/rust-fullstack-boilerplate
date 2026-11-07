//! `JobRegistry`: the handlers and schedules modules register in `jobs(&mut JobRegistry)`
//! (ENG-485, ENG-486, ENG-588).

use std::collections::BTreeMap;
use std::future::Future;
use std::str::FromStr;
use std::sync::Arc;

use apalis_cron::Schedule;
use serde::Serialize;
use serde::de::DeserializeOwned;

use crate::job::{HandlerOptions, Job, JobResult, validate_name};
use crate::{BoxFuture, QueueError};

pub(crate) type HandlerFn = Arc<dyn Fn(Job) -> BoxFuture<'static, JobResult> + Send + Sync>;

#[derive(Clone)]
pub(crate) struct Registered {
    pub handler: HandlerFn,
    pub opts: HandlerOptions,
}

/// A cron schedule: on each tick (UTC) it enqueues `job` with `payload`.
#[derive(Clone)]
pub(crate) struct ScheduleEntry {
    pub id: String,
    pub spec: String,
    pub cron: Schedule,
    pub job: String,
    pub payload: serde_json::Value,
}

/// The job table of one process: one handler per exact job name, plus the schedules.
#[derive(Clone, Default)]
pub struct JobRegistry {
    pub(crate) handlers: BTreeMap<String, Registered>,
    pub(crate) schedules: Vec<ScheduleEntry>,
    declared: Vec<String>,
}

impl std::fmt::Debug for JobRegistry {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("JobRegistry")
            .field("handlers", &self.handlers.keys().collect::<Vec<_>>())
            .field(
                "schedules",
                &self.schedules.iter().map(|s| &s.id).collect::<Vec<_>>(),
            )
            .finish()
    }
}

impl JobRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    /// Binds `handler` to the exact job `name` with the default [`HandlerOptions`].
    pub fn register<F, Fut>(&mut self, name: &str, handler: F) -> Result<&mut Self, QueueError>
    where
        F: Fn(Job) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = JobResult> + Send + 'static,
    {
        self.register_with(name, HandlerOptions::default(), handler)
    }

    /// Binds `handler` to `name` with `opts`; a second handler for one name is refused.
    pub fn register_with<F, Fut>(
        &mut self,
        name: &str,
        opts: HandlerOptions,
        handler: F,
    ) -> Result<&mut Self, QueueError>
    where
        F: Fn(Job) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = JobResult> + Send + 'static,
    {
        validate_name(name)?;
        if self.handlers.contains_key(name) {
            return Err(QueueError::DuplicateHandler(name.to_owned()));
        }
        let handler: HandlerFn = Arc::new(move |job| Box::pin(handler(job)));
        self.handlers
            .insert(name.to_owned(), Registered { handler, opts });
        Ok(self)
    }

    /// Like [`Self::register_with`] with the payload decoded into `T`; a payload that does not
    /// decode fails the job permanently.
    pub fn register_typed<T, F, Fut>(
        &mut self,
        name: &str,
        opts: HandlerOptions,
        handler: F,
    ) -> Result<&mut Self, QueueError>
    where
        T: DeserializeOwned + Send + 'static,
        F: Fn(T, Job) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = JobResult> + Send + 'static,
    {
        let handler = Arc::new(handler);
        self.register_with(name, opts, move |job: Job| {
            let handler = Arc::clone(&handler);
            async move {
                let payload = job.payload::<T>()?;
                handler(payload, job).await
            }
        })
    }

    /// Declares a job name this process enqueues and must handle; [`Self::check`] fails boot when
    /// it has no handler (ENG-588).
    pub fn declare(&mut self, name: &str) -> &mut Self {
        self.declared.push(name.to_owned());
        self
    }

    /// Adds a cron schedule (ENG-486). `id` names it and dedupes its ticks across processes;
    /// `spec` is a 5-field cron (`min hour dom month dow`) in UTC, or 6 fields with seconds first;
    /// each tick enqueues `job` with `payload`.
    pub fn schedule<P: Serialize>(
        &mut self,
        id: &str,
        spec: &str,
        job: &str,
        payload: &P,
    ) -> Result<&mut Self, QueueError> {
        validate_name(job)?;
        if id.is_empty() || self.schedules.iter().any(|s| s.id == id) {
            return Err(QueueError::InvalidSchedule {
                id: id.to_owned(),
                reason: "duplicate or empty id".into(),
            });
        }
        let cron = parse_cron(spec).map_err(|reason| QueueError::InvalidSchedule {
            id: id.to_owned(),
            reason,
        })?;
        let payload =
            serde_json::to_value(payload).map_err(|e| QueueError::Payload(e.to_string()))?;
        self.schedules.push(ScheduleEntry {
            id: id.to_owned(),
            spec: spec.to_owned(),
            cron,
            job: job.to_owned(),
            payload,
        });
        Ok(self)
    }

    /// Merges the registrations of `other` (one registry per module, merged by `rb_app`).
    pub fn merge(&mut self, other: JobRegistry) -> Result<&mut Self, QueueError> {
        for (name, reg) in other.handlers {
            if self.handlers.contains_key(&name) {
                return Err(QueueError::DuplicateHandler(name));
            }
            self.handlers.insert(name, reg);
        }
        for s in other.schedules {
            if self.schedules.iter().any(|x| x.id == s.id) {
                return Err(QueueError::InvalidSchedule {
                    id: s.id,
                    reason: "duplicate id".into(),
                });
            }
            self.schedules.push(s);
        }
        self.declared.extend(other.declared);
        Ok(self)
    }

    /// Boot check: every declared name and every schedule's job has a handler.
    pub fn check(&self) -> Result<(), QueueError> {
        let missing = self
            .declared
            .iter()
            .chain(self.schedules.iter().map(|s| &s.job))
            .find(|n| !self.handlers.contains_key(*n));
        match missing {
            Some(name) => Err(QueueError::MissingHandler(name.clone())),
            None => Ok(()),
        }
    }

    /// The registered job names (sorted).
    pub fn names(&self) -> impl Iterator<Item = &str> {
        self.handlers.keys().map(String::as_str)
    }

    pub(crate) fn get(&self, name: &str) -> Option<&Registered> {
        self.handlers.get(name)
    }
}

/// Parses a 5-field spec (seconds = 0 prepended) or a 6/7-field one.
fn parse_cron(spec: &str) -> Result<Schedule, String> {
    let fields = spec.split_whitespace().count();
    let full = if fields == 5 {
        format!("0 {spec}")
    } else {
        spec.to_owned()
    };
    Schedule::from_str(&full).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: register refuses a duplicate name and an invalid name"]
    fn register_refuses_duplicate_and_invalid() {}

    #[test]
    #[ignore = "test ticket: schedule parses 5-field UTC specs, refuses bad specs and duplicate ids"]
    fn schedule_parses_and_refuses() {}

    #[test]
    #[ignore = "test ticket: check fails on a declared name or schedule job without a handler"]
    fn check_reports_missing_handler() {}
}
