//! The probes, outside `/v1` (ENG-58, ENG-575, ENG-599): `/healthz` is liveness and in the contract
//! (operation `healthz`, tag `health`, as Go); `/readyz` is readiness, a plain route outside the
//! contract: 200 when every [`ReadyCheck`] answers within a second, 503 otherwise and from the
//! moment the shutdown starts.

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use axum::Router;
use axum::extract::State;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use rb_kernel_core::{AppError, codes};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::error::quiet_problem_response;
use crate::extract::Json;

// The liveness body (a plain comment: the component has no description, as in Go).
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[schema(as = HealthOutputBody)]
pub struct HealthzResponse {
    /// Always ok while the process serves requests
    #[schema(examples("ok"))]
    pub status: String,
}

/// Liveness probe.
#[utoipa::path(
    get,
    path = "/healthz",
    operation_id = "healthz",
    tag = "health",
    summary = "Liveness probe",
    responses((status = 200, description = "OK", body = HealthzResponse))
)]
pub async fn healthz() -> Json<HealthzResponse> {
    Json(HealthzResponse {
        status: "ok".to_owned(),
    })
}

/// What one ping returns: `Err` with the reason when the dependency does not answer.
pub type CheckFuture<'a> = Pin<Box<dyn Future<Output = Result<(), String>> + Send + 'a>>;

/// A dependency `/readyz` pings (the database, the cache); `rb_app` adapts each component to it.
pub trait ReadyCheck: Send + Sync {
    /// Name in the log line (`database`, `cache`).
    fn name(&self) -> &'static str;
    /// One ping; a cache miss is an answer, only an error is not ready.
    fn ping(&self) -> CheckFuture<'_>;
}

/// Bound of each ping (Go `readyCheckTimeout`).
const READY_CHECK_TIMEOUT: Duration = Duration::from_secs(1);

/// The readiness state: the checks and the shutdown flag. Cheap to clone.
#[derive(Clone, Default)]
pub struct Readiness {
    inner: Arc<Inner>,
}

#[derive(Default)]
struct Inner {
    stopping: AtomicBool,
    checks: Vec<Arc<dyn ReadyCheck>>,
}

impl std::fmt::Debug for Readiness {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Readiness")
            .field("stopping", &self.is_stopping())
            .field(
                "checks",
                &self
                    .inner
                    .checks
                    .iter()
                    .map(|c| c.name())
                    .collect::<Vec<_>>(),
            )
            .finish()
    }
}

impl Readiness {
    /// Readiness over `checks` (none: ready while not stopping).
    pub fn new(checks: Vec<Arc<dyn ReadyCheck>>) -> Self {
        Self {
            inner: Arc::new(Inner {
                stopping: AtomicBool::new(false),
                checks,
            }),
        }
    }

    /// Turns the probe to 503 for good (the first step of the shutdown).
    pub fn stop(&self) {
        self.inner.stopping.store(true, Ordering::SeqCst);
    }

    /// Whether the shutdown has started.
    pub fn is_stopping(&self) -> bool {
        self.inner.stopping.load(Ordering::SeqCst)
    }

    /// Pings every check, each within a second; the failures joined.
    pub async fn check(&self) -> Result<(), String> {
        let mut errs = Vec::new();
        for c in &self.inner.checks {
            match tokio::time::timeout(READY_CHECK_TIMEOUT, c.ping()).await {
                Ok(Ok(())) => {}
                Ok(Err(e)) => errs.push(format!("{}: {e}", c.name())),
                Err(_) => errs.push(format!("{}: no answer within 1s", c.name())),
            }
        }
        if errs.is_empty() {
            Ok(())
        } else {
            Err(errs.join("; "))
        }
    }

    /// `GET /readyz`.
    pub(crate) fn router(&self) -> Router {
        Router::new()
            .route("/readyz", get(readyz))
            .with_state(self.clone())
    }
}

async fn readyz(State(rd): State<Readiness>) -> Response {
    if rd.is_stopping() {
        return quiet_problem_response(&AppError::new(
            503,
            codes::TEMPORARILY_UNAVAILABLE,
            "shutting down",
        ));
    }
    if let Err(err) = rd.check().await {
        tracing::warn!(err = %err, "not ready");
        return quiet_problem_response(&AppError::new(
            503,
            codes::TEMPORARILY_UNAVAILABLE,
            "not ready",
        ));
    }
    Json(HealthzResponse {
        status: "ok".to_owned(),
    })
    .into_response()
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: /healthz answers 200 { status: ok }"]
    fn healthz_ok() {}

    #[test]
    #[ignore = "test ticket: /readyz 200 when every check answers, 503 TEMPORARILY_UNAVAILABLE when one fails or exceeds 1s"]
    fn readyz_checks() {}

    #[test]
    #[ignore = "test ticket: /readyz answers 503 shutting down after Readiness::stop"]
    fn readyz_stopping() {}
}
