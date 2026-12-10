//! [`TestApp`]: the real modules on a database of the test's own and the `rb_kernel_testkit`
//! fakes, driven in process (docs/rust-api-architecture.md, Testing). It lives here and not in the
//! testkit because only `rb_app` can wire the modules (ENG-581).

#![allow(dead_code, clippy::unwrap_used, clippy::expect_used)]

use std::ops::Deref;
use std::time::Duration;

use rb_app::{Runtime, modules};
use rb_infra_security::{AUDIENCE_ADMIN, AUDIENCE_MEMBER, Claims};
use rb_kernel_config::{Config, Vars};
use rb_kernel_core::ids;
use rb_kernel_db::Db;
use rb_kernel_http::{HttpSettings, Readiness};
use rb_kernel_platform::{Deps, Module};
use rb_kernel_testkit::{Fakes, TestClient, TestDb, email, seed_session, seed_staff, seed_user};

/// The booted application of one test. It derefs to its [`TestClient`]: `app.get("/v1/me")`.
pub struct TestApp {
    pub client: TestClient,
    pub deps: Deps,
    pub fakes: Fakes,
    jobs: Option<(rb_infra_queue::Workers, rb_infra_events::RelayHandle)>,
    _modules: Vec<Box<dyn Module>>,
    _runtime: Runtime,
    // Last, so it is dropped after everything that holds a connection.
    database: TestDb,
}

/// A signed-in member.
pub struct TestMember {
    pub id: String,
    pub email: String,
    pub token: String,
}

/// A signed-in staff account.
pub struct TestStaff {
    pub id: String,
    pub email: String,
    pub token: String,
}

#[derive(Default)]
pub struct TestAppBuilder {
    env: Vec<(String, String)>,
    run_jobs: bool,
}

impl TestAppBuilder {
    /// Sets a config variable, over the defaults of [`TestApp`].
    pub fn env(mut self, name: &str, value: &str) -> Self {
        self.env.push((name.to_owned(), value.to_owned()));
        self
    }

    /// Runs the real in-memory queue, workers and events relay instead of `fakes.queue` and
    /// `fakes.events`, for a test of what a job or a listener does.
    pub fn run_jobs(mut self) -> Self {
        self.run_jobs = true;
        self
    }

    /// `None` when `TEST_DATABASE_URL` is not set: the test returns early.
    pub async fn build(self) -> Option<TestApp> {
        let database = TestDb::create().await?;
        let mut vars: Vec<(String, String)> = [
            ("DATABASE_URL", database.url()),
            ("DB_MAX_OPEN_CONNS", "5"),
            ("DB_MAX_IDLE_CONNS", "0"),
            ("AUTH_OTP_SECRET", "otp-secret-otp-secret-otp-secret"),
            ("SMTP_HOST", ""),
        ]
        .map(|(k, v)| (k.to_owned(), v.to_owned()))
        .into();
        // A later pair wins.
        vars.extend(self.env);
        let cfg = Config::from_vars(&Vars::from_pairs(vars)).unwrap();
        let runtime = Runtime::build(cfg).await.unwrap();

        let fakes = Fakes::new();
        let mut deps = runtime.deps.clone();
        fakes.install(&mut deps);
        if !self.run_jobs {
            fakes.install_jobs(&mut deps);
        }
        let mods = modules::build(&deps).unwrap();
        let jobs = self.run_jobs.then(|| start_jobs(&runtime, &mods));
        let settings = HttpSettings::from_config(&deps.config);
        let routers = mods.iter().map(|m| m.router()).collect();
        let (router, _) = rb_kernel_http::build(&settings, routers, &Readiness::new(vec![]));
        Some(TestApp {
            client: TestClient::new(router),
            deps,
            fakes,
            jobs,
            _modules: mods,
            _runtime: runtime,
            database,
        })
    }
}

fn start_jobs(
    runtime: &Runtime,
    mods: &[Box<dyn Module>],
) -> (rb_infra_queue::Workers, rb_infra_events::RelayHandle) {
    let mut registry = rb_infra_queue::JobRegistry::new();
    for m in mods {
        m.jobs(&mut registry, &*runtime.outbox).unwrap();
    }
    let workers = runtime
        .queue
        .start(
            registry,
            rb_infra_queue::WorkerConfig {
                concurrency: 2,
                shutdown_timeout: Duration::from_secs(2),
            },
        )
        .unwrap();
    let relay =
        rb_infra_events::Relay::new(runtime.outbox.clone(), Duration::from_millis(100)).start();
    (workers, relay)
}

impl Deref for TestApp {
    type Target = TestClient;

    fn deref(&self) -> &TestClient {
        &self.client
    }
}

impl TestApp {
    pub fn builder() -> TestAppBuilder {
        TestAppBuilder::default()
    }

    /// [`TestAppBuilder::build`] with the defaults.
    pub async fn new() -> Option<Self> {
        Self::builder().build().await
    }

    pub fn db(&self) -> &Db {
        self.database.db()
    }

    /// A new member with a live session and an access token.
    pub async fn member(&self) -> TestMember {
        let address = email("member");
        let id = seed_user(self.db(), &address).await;
        let session = seed_session(
            self.db(),
            &id,
            &ids::new_string(),
            &ids::new_string(),
            chrono::Utc::now(),
        )
        .await;
        TestMember {
            token: self.token(&id, &session, AUDIENCE_MEMBER),
            id,
            email: address,
        }
    }

    /// A new staff account of `role` (enrolled, active) with a live session and a token.
    pub async fn staff(&self, role: &str) -> TestStaff {
        let address = email("staff");
        // Any secret: the seeded session is already past sign-in.
        let id = seed_staff(self.db(), &address, role, "x", Some("x")).await;
        let session =
            rb_kernel_testkit::seed_staff_session(self.db(), &id, &ids::new_string()).await;
        TestStaff {
            token: self.token(&id, &session, AUDIENCE_ADMIN),
            id,
            email: address,
        }
    }

    fn token(&self, subject: &str, session: &str, audience: &str) -> String {
        self.deps
            .tokens
            .issue(
                Claims::new(subject, session, audience),
                chrono::Duration::hours(1),
            )
            .unwrap()
            .value
    }

    /// Stops the workers and the relay of [`TestAppBuilder::run_jobs`] before the database goes.
    pub async fn shutdown(mut self) {
        if let Some((workers, relay)) = self.jobs.take() {
            workers.shutdown().await;
            relay.shutdown(Duration::from_secs(2)).await;
        }
    }
}

/// Polls `cond` for up to ten seconds, for what a background job does.
pub async fn eventually(what: &str, mut cond: impl FnMut() -> bool) {
    for _ in 0..200 {
        if cond() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    panic!("timed out: {what}");
}
