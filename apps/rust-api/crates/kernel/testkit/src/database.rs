//! [`TestDb`]: one database per test, cloned from a migrated template.
//!
//! The template is made once per set of migrations (its name carries their checksum, so a new
//! migration makes a new template) and every test gets `CREATE DATABASE … TEMPLATE …`, which
//! copies files instead of running the migrations again. Unlike a rolled-back transaction it
//! lets the code under test commit, run after-commit hooks and use as many connections as it
//! likes.

use std::str::FromStr;

use rb_kernel_core::ids;
use rb_kernel_db::{Db, DbOptions, MIGRATOR};
use sqlx::postgres::{PgConnectOptions, PgConnection};
use sqlx::{Connection, Executor};

/// The advisory lock that serialises making and cloning the template across test processes.
const LOCK: i64 = 0x7262_5f74_706c;

/// A migrated database of one test, dropped when this value is.
pub struct TestDb {
    db: Db,
    url: String,
    name: String,
    server_url: String,
}

impl TestDb {
    /// A fresh database on the server of `TEST_DATABASE_URL` (whose role needs `CREATEDB`), or
    /// `None` when the variable is not set (the test prints that it is skipped).
    pub async fn create() -> Option<Self> {
        let Ok(server_url) = std::env::var("TEST_DATABASE_URL") else {
            eprintln!("skipped: set TEST_DATABASE_URL (a Postgres role that may create databases)");
            return None;
        };
        let name = format!("rb_test_{}", ids::new().simple());
        let mut server = connect(&server_url).await;
        run(&mut server, &format!("SELECT pg_advisory_lock({LOCK})")).await;
        let template = ensure_template(&mut server, &server_url).await;
        run(
            &mut server,
            &format!("CREATE DATABASE {name} TEMPLATE {template}"),
        )
        .await;
        // Closing the session releases the lock.
        server.close().await.expect("close");

        let url = with_database(&server_url, &name);
        let db = pool(&url);
        Some(Self {
            db,
            url,
            name,
            server_url,
        })
    }

    /// A pool on this database.
    pub fn db(&self) -> &Db {
        &self.db
    }

    /// The URL of this database, for a `DATABASE_URL` config value.
    pub fn url(&self) -> &str {
        &self.url
    }

    pub fn name(&self) -> &str {
        &self.name
    }
}

impl Drop for TestDb {
    /// Drops the database, also when the test panicked. `drop` cannot await and the test's
    /// runtime may be single-threaded, so a thread with its own runtime does it.
    fn drop(&mut self) {
        let (url, name) = (self.server_url.clone(), self.name.clone());
        let dropped = std::thread::spawn(move || {
            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()?;
            rt.block_on(async {
                let mut server = PgConnection::connect(&url).await?;
                server
                    .execute(format!("DROP DATABASE IF EXISTS {name} WITH (FORCE)").as_str())
                    .await?;
                server.close().await
            })?;
            Ok::<(), Box<dyn std::error::Error + Send + Sync>>(())
        })
        .join();
        if !matches!(dropped, Ok(Ok(()))) {
            eprintln!("testkit: database {} was not dropped", self.name);
        }
    }
}

/// The template of the embedded migrations, made when missing. The caller holds [`LOCK`].
async fn ensure_template(server: &mut PgConnection, server_url: &str) -> String {
    let name = format!("rb_template_{:016x}", fingerprint());
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1)")
            .bind(&name)
            .fetch_one(&mut *server)
            .await
            .expect("look up the template database");
    if exists {
        return name;
    }
    // Migrated under another name first, so a run that dies half way leaves no usable template.
    let building = format!("{name}_building");
    run(
        server,
        &format!("DROP DATABASE IF EXISTS {building} WITH (FORCE)"),
    )
    .await;
    run(server, &format!("CREATE DATABASE {building}")).await;
    let db = pool(&with_database(server_url, &building));
    rb_kernel_db::migrate_up(&db)
        .await
        .expect("migrate the template database");
    db.close().await;
    run(
        server,
        &format!("ALTER DATABASE {building} RENAME TO {name}"),
    )
    .await;
    name
}

/// FNV-1a over the version and checksum of every embedded migration.
fn fingerprint() -> u64 {
    MIGRATOR
        .iter()
        .flat_map(|m| {
            m.version
                .to_le_bytes()
                .into_iter()
                .chain(m.checksum.iter().copied())
        })
        .fold(0xcbf2_9ce4_8422_2325, |h, b| {
            (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3)
        })
}

/// `url` pointing at the database `name`: the path is replaced, the query kept.
fn with_database(url: &str, name: &str) -> String {
    let (base, query) = match url.split_once('?') {
        Some((b, q)) => (b, format!("?{q}")),
        None => (url, String::new()),
    };
    let authority = base.find("://").map_or(0, |i| i + 3);
    let end = base[authority..]
        .find('/')
        .map_or(base.len(), |i| authority + i);
    format!("{}/{name}{query}", &base[..end])
}

async fn connect(url: &str) -> PgConnection {
    let options = PgConnectOptions::from_str(url).expect("TEST_DATABASE_URL");
    PgConnection::connect_with(&options)
        .await
        .expect("connect to TEST_DATABASE_URL")
}

async fn run(conn: &mut PgConnection, sql: &str) {
    conn.execute(sql)
        .await
        .unwrap_or_else(|e| panic!("testkit: {sql}: {e}"));
}

fn pool(url: &str) -> Db {
    let mut opts = DbOptions::new(url);
    opts.min_connections = 0;
    opts.max_connections = 5;
    // A migration may take longer than the statement timeout of the application.
    opts.statement_timeout = None;
    Db::connect_lazy(&opts).expect("database url")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn with_database_replaces_the_path() {
        for (from, want) in [
            ("postgres://u:p@h:5432/app", "postgres://u:p@h:5432/x"),
            (
                "postgresql://u@h/app?sslmode=disable",
                "postgresql://u@h/x?sslmode=disable",
            ),
            ("postgres://u@h:5432", "postgres://u@h:5432/x"),
        ] {
            assert_eq!(with_database(from, "x"), want);
        }
    }

    #[tokio::test]
    async fn each_database_is_migrated_isolated_and_dropped() {
        let Some(a) = TestDb::create().await else {
            return;
        };
        let b = TestDb::create().await.expect("second database");
        crate::seed_user(a.db(), "only-in-a@example.test").await;
        let count = "SELECT count(*) FROM users";
        assert_eq!(crate::fetch_i64(a.db(), count, &[]).await, 1);
        assert_eq!(crate::fetch_i64(b.db(), count, &[]).await, 0);
        let name = a.name().to_owned();
        drop(a);
        let left = crate::fetch_i64(
            b.db(),
            "SELECT count(*) FROM pg_database WHERE datname = $1",
            &[(&name).into()],
        )
        .await;
        assert_eq!(left, 0, "{name} is dropped with its TestDb");
    }
}
