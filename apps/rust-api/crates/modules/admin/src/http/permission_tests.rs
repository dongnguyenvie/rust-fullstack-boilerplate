//! Permission comes before validation: a staff member without the permission is answered 403,
//! whatever the input; one with it gets the 422. The real router, no database.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;
use std::time::Duration;

use async_trait::async_trait;
use axum::Router;
use rb_infra_audit::MemoryAuditWriter;
use rb_infra_cache::CacheError;
use rb_infra_mailer::{Renderer, TemplatedMailer};
use rb_infra_ratelimit::{Limiter, Outcome, Rule};
use rb_infra_security::{
    Cipher, Claims, CryptoError, HashError, PasswordHashing, Token, TokenError, TokenProvider,
};
use rb_kernel_core::{AppError, Page, SystemClock};
use rb_kernel_db::{Db, DbOptions};
use rb_kernel_http::{AdminPrincipal, AdminValidator, Guards, ValidateFuture};
use rb_kernel_testkit::{CaptureMailer, FakeQueue, TestClient};
use serde_json::{Value, json};

use crate::app::{
    Components, Consumers, Metrics, MetricsComponents, UseCases, UserDirectory, UserListItem,
    UserSearch,
};

/// What a refused or invalid request never reaches.
struct Unused;

impl TokenProvider for Unused {
    fn issue(&self, _: Claims, _: chrono::Duration) -> Result<Token, TokenError> {
        unreachable!()
    }
    fn parse(&self, _: &str, _: &str) -> Result<Claims, TokenError> {
        unreachable!()
    }
}

#[async_trait]
impl PasswordHashing for Unused {
    async fn hash(&self, _: &str) -> Result<String, HashError> {
        unreachable!()
    }
    async fn verify(&self, _: &str, _: &str) -> Result<bool, HashError> {
        unreachable!()
    }
}

impl Cipher for Unused {
    fn encrypt(&self, _: &str) -> Result<String, CryptoError> {
        unreachable!()
    }
    fn decrypt(&self, _: &str) -> Result<String, CryptoError> {
        unreachable!()
    }
}

#[async_trait]
impl Limiter for Unused {
    async fn allow(&self, _: &str, _: Rule) -> Result<Outcome, CacheError> {
        unreachable!()
    }
    async fn close(&self) -> Result<(), CacheError> {
        unreachable!()
    }
}

#[async_trait]
impl UserDirectory for Unused {
    async fn search(&self, _: UserSearch) -> Result<Page<UserListItem>, AppError> {
        unreachable!()
    }
    async fn exists(&self, _: &str) -> Result<bool, AppError> {
        unreachable!()
    }
}

/// The staff account of a token is its role: `Bearer admin`, `Bearer nobody`.
struct RoleToken;

impl AdminValidator for RoleToken {
    fn validate_admin_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, AdminPrincipal> {
        Box::pin(async move {
            Ok(AdminPrincipal {
                admin_id: rb_kernel_core::ids::new_string(),
                session_id: rb_kernel_core::ids::new_string(),
                role: token.to_owned(),
            })
        })
    }
}

/// Every operation refuses `nobody` with 403 and, so the input really is invalid, answers `admin`
/// with 422 at `location`.
async fn assert_permission_first(app: Router, cases: &[(&str, String, Option<Value>, &str)]) {
    let client = TestClient::new(app);
    for (method, uri, body, location) in cases {
        for role in ["nobody", "admin"] {
            let mut req = client.request(method.parse().unwrap(), uri).bearer(role);
            if let Some(body) = body {
                req = req.json(body);
            }
            let res = req.send().await;
            if role == "nobody" {
                res.assert_problem(403, "PERMISSION_REQUIRED");
            } else {
                res.assert_problem(422, "VALIDATION_FAILED")
                    .assert_json("errors.0.location", *location);
            }
        }
    }
}

/// The router over an unreachable database: the `permission_denied` audit fails and is only logged.
fn app() -> Router {
    let mut options = DbOptions::new("postgres://u:p@127.0.0.1:1/none");
    options.min_connections = 0;
    options.acquire_timeout = Duration::from_millis(100);
    let db = Db::connect_lazy(&options).unwrap();
    let guards = Arc::new(Guards::new());
    guards.bind_admin(Arc::new(RoleToken)).unwrap();
    let (store, daily_metrics) = crate::stores();
    let cases = Arc::new(UseCases::new(Components {
        repo: store.clone(),
        staff: store.clone(),
        audit_log: store,
        mail: Arc::new(TemplatedMailer::new(
            Renderer::embedded(),
            Arc::new(CaptureMailer::new()),
        )),
        web_url: String::new(),
        db: db.clone(),
        clock: Arc::new(SystemClock),
        tokens: Arc::new(Unused),
        hasher: Arc::new(Unused),
        cipher: Arc::new(Unused),
        audit: Arc::new(MemoryAuditWriter::new()),
        limiter: Arc::new(Unused),
        guards: guards.clone(),
        consumers: Consumers {
            users: Arc::new(Unused),
            sections: Vec::new(),
        },
    }));
    let metrics = Arc::new(Metrics::new(MetricsComponents {
        repo: daily_metrics,
        sources: Vec::new(),
        db,
        clock: Arc::new(SystemClock),
        jobs: Arc::new(FakeQueue::new()),
        guards,
    }));
    super::router(cases, metrics).split_for_parts().0
}

#[tokio::test]
async fn permission_is_checked_before_validation() {
    let account = |op: &str| format!("/admin/accounts/nope/{op}");
    assert_permission_first(
        app(),
        &[
            (
                "POST",
                "/admin/accounts".to_owned(),
                Some(json!({ "email": "nope", "role": "admin" })),
                "body.email",
            ),
            ("POST", account("disable"), None, "path.id"),
            ("POST", account("enable"), None, "path.id"),
            ("POST", account("reset-totp"), None, "path.id"),
            (
                "PUT",
                account("role"),
                Some(json!({ "role": "admin" })),
                "path.id",
            ),
            (
                "GET",
                "/admin/audit-log?first=0".to_owned(),
                None,
                "query.first",
            ),
            (
                "GET",
                "/admin/users?first=0".to_owned(),
                None,
                "query.first",
            ),
            ("GET", "/admin/metrics".to_owned(), None, "query.from"),
            // an unknown metric is refused by the query reader, still after the permission
            (
                "GET",
                "/admin/metrics?from=2026-01-01&to=2026-01-31&metrics=NOPE".to_owned(),
                None,
                "query.metrics",
            ),
        ],
    )
    .await;
}
