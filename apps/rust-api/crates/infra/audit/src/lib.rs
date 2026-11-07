//! `rb_infra_audit`: the admin audit log (`admin_audit_events`), Go `component/audit`.
//!
//! [`AuditWriter::write`] takes the caller's `&mut Tx`, so a change and its audit row commit
//! together and a failed write fails the transaction (RB-1 Design, `kernel/db`). Drivers:
//! [`PostgresAuditWriter`] (the table the Go API also writes) and [`MemoryAuditWriter`] (tests,
//! OpenAPI dump: records the event, touches no database).
//!
//! The actor IP and user agent are hashed (SHA-256 hex, as Go) and never stored raw; before/after
//! states are redacted by the caller.

use std::future::Future;
use std::pin::Pin;
use std::sync::Mutex;

use chrono::{DateTime, Utc};
use rb_kernel_db::Tx;
use uuid::Uuid;

/// One audit row.
#[derive(Debug, Clone, Default)]
pub struct AuditEvent {
    /// Generated (UUID v7) when `None`.
    pub id: Option<Uuid>,
    /// The admin account; `None` for system events.
    pub actor_id: Option<Uuid>,
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<String>,
    pub target_user_id: Option<Uuid>,
    /// The request id of the call (the Go writer read it from the context; here the caller sets it).
    pub request_id: Option<String>,
    pub before_state: Option<serde_json::Value>,
    pub after_state: Option<serde_json::Value>,
    /// Raw; hashed by the writer.
    pub actor_ip: Option<String>,
    /// Raw; hashed by the writer.
    pub user_agent: Option<String>,
    /// Now when `None`.
    pub created_at: Option<DateTime<Utc>>,
}

/// Why a write failed.
#[derive(Debug, thiserror::Error)]
pub enum AuditError {
    #[error("audit: {0}")]
    Db(#[from] rb_kernel_db::DbError),
}

/// A boxed future, so [`AuditWriter`] stays object safe (`Arc<dyn AuditWriter>` in Deps).
pub type AuditFuture<'a> = Pin<Box<dyn Future<Output = Result<(), AuditError>> + Send + 'a>>;

/// Appends events inside the caller's transaction.
pub trait AuditWriter: Send + Sync {
    fn write<'a, 'c>(&'a self, tx: &'a mut Tx<'c>, event: AuditEvent) -> AuditFuture<'a>
    where
        'c: 'a;
}

fn hashed(s: Option<&str>) -> Option<String> {
    s.filter(|s| !s.is_empty())
        .map(|s| rb_infra_security::sha256_hex(s.as_bytes()))
}

/// Writes to `admin_audit_events` on the transaction's connection.
#[derive(Debug, Clone, Copy, Default)]
pub struct PostgresAuditWriter;

impl AuditWriter for PostgresAuditWriter {
    fn write<'a, 'c>(&'a self, tx: &'a mut Tx<'c>, e: AuditEvent) -> AuditFuture<'a>
    where
        'c: 'a,
    {
        Box::pin(async move {
            let id = match e.id {
                Some(id) => id,
                None => rb_kernel_core::ids::new(),
            };
            let created_at = e.created_at.unwrap_or_else(Utc::now);
            sqlx::query(
                "INSERT INTO admin_audit_events \
                 (id, actor_id, action, entity_type, entity_id, target_user_id, request_id, \
                  before_state, after_state, actor_ip_hash, user_agent_hash, created_at) \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
            )
            .bind(id)
            .bind(e.actor_id)
            .bind(&e.action)
            .bind(&e.entity_type)
            .bind(e.entity_id.as_deref().filter(|s| !s.is_empty()))
            .bind(e.target_user_id)
            .bind(e.request_id.as_deref().filter(|s| !s.is_empty()))
            .bind(e.before_state.as_ref())
            .bind(e.after_state.as_ref())
            .bind(hashed(e.actor_ip.as_deref()))
            .bind(hashed(e.user_agent.as_deref()))
            .bind(created_at)
            .execute(tx.executor())
            .await
            .map_err(rb_kernel_db::DbError::from_sqlx)?;
            Ok(())
        })
    }
}

/// Records events in memory; the transaction is ignored.
#[derive(Debug, Default)]
pub struct MemoryAuditWriter {
    events: Mutex<Vec<AuditEvent>>,
}

impl MemoryAuditWriter {
    pub fn new() -> Self {
        Self::default()
    }

    /// The events written so far.
    pub fn events(&self) -> Vec<AuditEvent> {
        self.events.lock().map(|g| g.clone()).unwrap_or_default()
    }
}

impl AuditWriter for MemoryAuditWriter {
    fn write<'a, 'c>(&'a self, _tx: &'a mut Tx<'c>, event: AuditEvent) -> AuditFuture<'a>
    where
        'c: 'a,
    {
        Box::pin(async move {
            if let Ok(mut g) = self.events.lock() {
                g.push(event);
            }
            Ok(())
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (integration): a Postgres write joins the caller's Tx and rolls back with it"]
    fn postgres_write_joins_tx() {}

    #[test]
    #[ignore = "test ticket (integration): actor_ip_hash / user_agent_hash are SHA-256 hex, never the raw value; empty ids store NULL"]
    fn postgres_hashes_ip_and_agent() {}

    #[test]
    #[ignore = "test ticket (integration): a row written by Go and one by Rust have the same column shape"]
    fn rows_match_go_shape() {}
}
