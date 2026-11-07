//! [`PostgresOutbox`]: the `outbox_events` table (goose migration
//! `20261031132448_events_outbox.sql`, ENG-593), written on the caller's transaction and relayed
//! with `FOR UPDATE SKIP LOCKED`, so any number of worker processes relay each event once
//! (ENG-589). Same table, columns and statements as Go `component/events/postgres`.

use std::sync::Arc;

use chrono::{DateTime, Utc};
use tokio::sync::Notify;
use uuid::Uuid;

use rb_infra_queue::{BoxFuture, Queue};
use rb_kernel_db::{Db, DbError, Tx};

use crate::{BATCH_SIZE, Event, EventsError, Outbox, Publisher, Router, Routes, check_topic};

/// The Postgres [`Outbox`].
pub struct PostgresOutbox {
    db: Db,
    queue: Arc<dyn Queue>,
    routes: Routes,
    wake: Arc<Notify>,
}

impl std::fmt::Debug for PostgresOutbox {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PostgresOutbox")
            .field("routes", &self.routes)
            .finish_non_exhaustive()
    }
}

impl PostgresOutbox {
    /// The outbox on `db`; its relay enqueues into `queue`.
    pub fn new(db: Db, queue: Arc<dyn Queue>) -> Self {
        Self {
            db,
            queue,
            routes: Routes::new(),
            wake: Arc::new(Notify::new()),
        }
    }

    /// The routes [`crate::listen`] fills.
    pub fn routes(&self) -> &Routes {
        &self.routes
    }
}

#[derive(sqlx::FromRow)]
struct Row {
    id: Uuid,
    topic: String,
    payload: serde_json::Value,
    created_at: DateTime<Utc>,
}

impl Publisher for PostgresOutbox {
    fn publish<'a, 'c>(
        &'a self,
        tx: &'a mut Tx<'c>,
        topic: &'a str,
        payload: serde_json::Value,
    ) -> BoxFuture<'a, Result<(), EventsError>> {
        Box::pin(async move {
            check_topic(topic)?;
            sqlx::query(
                "INSERT INTO outbox_events (id, topic, payload, created_at) VALUES ($1, $2, $3, $4)",
            )
            .bind(rb_kernel_core::ids::new())
            .bind(topic)
            .bind(payload)
            .bind(Utc::now())
            .execute(tx.executor())
            .await
            .map_err(DbError::from_sqlx)?;
            // Wake this process's relay once the event is visible (ENG-586 after_commit).
            let wake = Arc::clone(&self.wake);
            tx.after_commit(async move { wake.notify_one() });
            Ok(())
        })
    }
}

impl Router for PostgresOutbox {
    fn route(&self, lane: &str, topic: &str) {
        self.routes.route(lane, topic);
    }
}

impl Outbox for PostgresOutbox {
    fn relay_once(&self) -> BoxFuture<'_, Result<usize, EventsError>> {
        Box::pin(async move {
            // Dropping `tx` on an early return rolls the claim back.
            let mut tx = self.db.begin().await?;
            let rows: Vec<Row> = sqlx::query_as(
                "SELECT id, topic, payload, created_at FROM outbox_events \
                 WHERE relayed_at IS NULL ORDER BY created_at, id LIMIT $1 FOR UPDATE SKIP LOCKED",
            )
            .bind(BATCH_SIZE as i64)
            .fetch_all(tx.executor())
            .await
            .map_err(DbError::from_sqlx)?;

            let mut done: Vec<Uuid> = Vec::with_capacity(rows.len());
            for row in rows {
                let event = Event {
                    id: row.id.to_string(),
                    topic: row.topic,
                    payload: row.payload,
                    created_at: row.created_at,
                };
                match self.routes.enqueue(Some(&*self.queue), &event).await {
                    Ok(()) => done.push(row.id),
                    // Shutting down: the batch rolls back and waits for the next start.
                    Err(e) if e.is_closed() => return Err(e),
                    Err(e) => {
                        tracing::error!(
                            component = "events",
                            event = %event.id,
                            topic = %event.topic,
                            error = %e,
                            "events: relay of one event failed"
                        );
                        sqlx::query(
                            "UPDATE outbox_events SET attempts = attempts + 1, last_error = $1 \
                             WHERE id = $2",
                        )
                        .bind(e.to_string())
                        .bind(row.id)
                        .execute(tx.executor())
                        .await
                        .map_err(DbError::from_sqlx)?;
                    }
                }
            }
            if !done.is_empty() {
                sqlx::query("UPDATE outbox_events SET relayed_at = $1 WHERE id = ANY($2)")
                    .bind(Utc::now())
                    .bind(&done)
                    .execute(tx.executor())
                    .await
                    .map_err(DbError::from_sqlx)?;
            }
            tx.commit().await?;
            Ok(done.len())
        })
    }

    fn sweep(&self, before: DateTime<Utc>, limit: i64) -> BoxFuture<'_, Result<u64, EventsError>> {
        Box::pin(async move {
            let res = sqlx::query(
                "DELETE FROM outbox_events WHERE id IN (\
                 SELECT id FROM outbox_events WHERE relayed_at IS NOT NULL AND relayed_at < $1 \
                 ORDER BY relayed_at LIMIT $2)",
            )
            .bind(before)
            .bind(limit)
            .execute(self.db.pool())
            .await
            .map_err(DbError::from_sqlx)?;
            Ok(res.rows_affected())
        })
    }

    fn woken(&self) -> &Notify {
        &self.wake
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (integration, Postgres): publish inserts on the tx; a rollback leaves no row"]
    fn publish_joins_transaction() {}

    #[test]
    #[ignore = "test ticket (integration, Postgres): a commit that published wakes the relay"]
    fn commit_wakes_relay() {}

    #[test]
    #[ignore = "test ticket (integration, Postgres): relay_once enqueues one job per lane and marks rows relayed"]
    fn relay_once_enqueues_and_marks() {}

    #[test]
    #[ignore = "test ticket (integration, Postgres): a failed enqueue records attempts and last_error and keeps the row"]
    fn relay_once_records_failure() {}

    #[test]
    #[ignore = "test ticket (integration, Postgres): two relays in parallel relay each event once (SKIP LOCKED)"]
    fn relay_once_skip_locked() {}

    #[test]
    #[ignore = "test ticket (integration, Postgres): sweep deletes relayed rows older than before, up to limit"]
    fn sweep_deletes_old_relayed() {}
}
