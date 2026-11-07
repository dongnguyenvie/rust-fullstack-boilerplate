//! `rb_kernel_testkit`: builders for the Postgres suites (RB-3.10). A suite reads
//! `TEST_DATABASE_URL` (a database migrated by `pnpm --filter api db:migrate`, goose owns the
//! schema, ENG-593) through [`db`] and is skipped when it is not set. Every builder uses a fresh
//! UUID v7 and a unique address, so suites never clean up and never collide.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use chrono::{DateTime, Duration, Utc};
use rb_kernel_core::ids;
use rb_kernel_db::{Db, DbOptions};

/// The pool of `TEST_DATABASE_URL`, or `None` (the suite prints that it is skipped).
pub fn db() -> Option<Db> {
    let Ok(url) = std::env::var("TEST_DATABASE_URL") else {
        eprintln!("skipped: set TEST_DATABASE_URL (a goose-migrated Postgres)");
        return None;
    };
    let mut opts = DbOptions::new(url);
    opts.min_connections = 0;
    opts.max_connections = 5;
    Some(Db::connect_lazy(&opts).expect("TEST_DATABASE_URL"))
}

/// A unique address in the `example.test` domain.
pub fn email(tag: &str) -> String {
    format!("{tag}-{}@example.test", ids::new_string())
}

/// A user row; returns its id. Status `ACTIVE`, onboarded.
pub async fn seed_user(db: &Db, email: &str) -> String {
    seed_user_with(db, email, "ACTIVE").await
}

/// A user row in `status`; returns its id.
pub async fn seed_user_with(db: &Db, email: &str, status: &str) -> String {
    let id = ids::new_string();
    sqlx::query(
        "INSERT INTO users (id, email, status, created_at, updated_at) \
         VALUES ($1::uuid, $2, $3, now(), now())",
    )
    .bind(&id)
    .bind(email)
    .bind(status)
    .execute(db.pool())
    .await
    .expect("seed user");
    id
}

/// A live session row of `user_id` on `device_id`; returns its id.
pub async fn seed_session(
    db: &Db,
    user_id: &str,
    device_id: &str,
    refresh_hash: &str,
    last_used_at: DateTime<Utc>,
) -> String {
    let id = ids::new_string();
    sqlx::query(
        "INSERT INTO sessions (id, user_id, device_id, platform, refresh_token_hash, expires_at, \
         last_used_at, created_at, updated_at) \
         VALUES ($1::uuid, $2::uuid, $3, 'IOS', $4, $5, $6, now(), now())",
    )
    .bind(&id)
    .bind(user_id)
    .bind(device_id)
    .bind(refresh_hash)
    .bind(Utc::now() + Duration::days(30))
    .bind(last_used_at)
    .execute(db.pool())
    .await
    .expect("seed session");
    id
}

/// The row count of `SELECT count(*) FROM <table> WHERE <column> = $1::uuid`.
pub async fn count_of(db: &Db, table: &str, column: &str, id: &str) -> i64 {
    sqlx::query_scalar(&format!(
        "SELECT count(*) FROM {table} WHERE {column} = $1::uuid"
    ))
    .bind(id)
    .fetch_one(db.pool())
    .await
    .expect("count")
}
