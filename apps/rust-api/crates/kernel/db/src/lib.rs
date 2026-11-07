//! `rb_kernel_db`: the database kernel of the Rust API (ENG-586, mirrors Go `common/dbtx`, ENG-489).
//!
//! - [`Db`]: the sqlx Postgres pool, built lazily from [`DbOptions`] so a process that never
//!   queries (`/healthz`, `rb_bin_cli openapi`) needs no database.
//! - [`Tx`]: the only transaction carrier. A use case opens it with [`Db::begin`] or [`in_tx`] and
//!   passes `&mut Tx` to every repository, port or component method that must join it. Nesting is a
//!   savepoint ([`Tx::nested`]); dropping a `Tx` without [`Tx::commit`] rolls back.
//! - [`Tx::after_commit`]: work that is not a domain event (a realtime announce, a provider call),
//!   spawned once after the outermost commit, discarded by a rollback.
//! - [`Conn`]: what a repository method that may run inside or outside a transaction takes: the
//!   pool or the open transaction's connection, never both. Inside a transaction there is no way
//!   to reach the pool through it, so nothing asks for a second connection (the Go pool-freeze
//!   lesson).
//! - [`first`], [`DbError`] and [`map_constraint`]: one optional row, and the constraint name of a
//!   unique / foreign key / check violation turned into the caller's error (an `AppError`).
//!
//! Queries are runtime `sqlx::query_as` with `FromRow`, never the `query!` macros (ENG-582), so no
//! gate needs a database.
//!
//! # A use case with two writes and an after-commit action
//!
//! ```no_run
//! use rb_kernel_db::{Db, DbError, Tx, in_tx};
//!
//! # #[derive(Debug)] struct AppError;
//! # impl From<DbError> for AppError { fn from(_: DbError) -> Self { AppError } }
//! # struct Announcer;
//! # impl Announcer { async fn announce(&self, _id: i64) {} }
//! // Repositories (in `infra/`) take `&mut Tx` when they must not run alone.
//! async fn insert_order(tx: &mut Tx<'_>, id: i64) -> Result<(), DbError> {
//!     let mut conn = tx.conn().acquire().await?;
//!     sqlx::query("INSERT INTO orders (id) VALUES ($1)")
//!         .bind(id)
//!         .execute(&mut *conn)
//!         .await?;
//!     Ok(())
//! }
//!
//! async fn insert_audit(tx: &mut Tx<'_>, id: i64) -> Result<(), DbError> {
//!     let mut conn = tx.conn().acquire().await?;
//!     sqlx::query("INSERT INTO audit (order_id) VALUES ($1)")
//!         .bind(id)
//!         .execute(&mut *conn)
//!         .await?;
//!     Ok(())
//! }
//!
//! // The use case (in `app/`): both writes commit together, the announce runs after the commit.
//! async fn place_order(
//!     db: &Db,
//!     announcer: std::sync::Arc<Announcer>,
//!     id: i64,
//! ) -> Result<i64, AppError> {
//!     in_tx(db, |tx| {
//!         Box::pin(async move {
//!             insert_order(tx, id).await?;
//!             insert_audit(tx, id).await?;
//!             tx.after_commit(async move { announcer.announce(id).await });
//!             Ok(id)
//!         })
//!     })
//!     .await
//! }
//! ```

mod conn;
mod error;
mod pool;
mod tx;

pub use conn::{Conn, ConnGuard, first};
pub use error::{ConstraintKind, ConstraintRule, DbError, map_constraint};
pub use pool::{Db, DbOptions};
pub use tx::{Tx, TxFuture, in_tx};

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: commit runs two writes atomically and spawns after_commit once"]
    fn commit_runs_after_commit_once() {}

    #[test]
    #[ignore = "test ticket: drop without commit rolls back and discards after_commit"]
    fn drop_rolls_back_and_discards_after_commit() {}

    #[test]
    #[ignore = "test ticket: in_tx rolls back when the closure returns Err"]
    fn in_tx_rolls_back_on_err() {}

    #[test]
    #[ignore = "test ticket: nested commit releases the savepoint; its after_commit waits for the outer commit"]
    fn nested_commit_defers_after_commit_to_outer() {}

    #[test]
    #[ignore = "test ticket: nested drop rolls back to the savepoint and keeps the outer writes"]
    fn nested_drop_rolls_back_to_savepoint() {}

    #[test]
    #[ignore = "test ticket: unique / foreign key / check violations map by constraint name"]
    fn constraint_violations_map_by_name() {}

    #[test]
    #[ignore = "test ticket: lazy pool builds without a reachable database"]
    fn lazy_pool_needs_no_database() {}

    #[test]
    #[ignore = "test ticket: statement_timeout is set on every pooled connection"]
    fn statement_timeout_on_each_connection() {}
}
