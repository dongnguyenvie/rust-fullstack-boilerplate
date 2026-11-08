//! The sqlx implementation of [`Repository`] (Go `module/moderation/storage`). Stateless: every
//! method takes the [`Conn`] to run on.

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_kernel_db::{Conn, DbError, first};
use sqlx::postgres::{PgArguments, PgRow};
use sqlx::query::{Query, QueryAs};

use crate::app::Repository;
use crate::domain::{Action, BanEntry};

/// The repository of the module's tables.
pub struct PgStore;

#[derive(sqlx::FromRow)]
struct ActionRow {
    id: String,
    user_id: String,
    r#type: String,
    reason: String,
    note: String,
    expires_at: Option<DateTime<Utc>>,
    actor_id: Option<String>,
    report_id: Option<String>,
    acknowledged_at: Option<DateTime<Utc>>,
    created_at: DateTime<Utc>,
}

impl From<ActionRow> for Action {
    fn from(r: ActionRow) -> Self {
        Self {
            id: r.id,
            user_id: r.user_id,
            r#type: r.r#type,
            reason: r.reason,
            note: r.note,
            expires_at: r.expires_at,
            actor_id: r.actor_id,
            report_id: r.report_id,
            acknowledged_at: r.acknowledged_at,
            created_at: r.created_at,
        }
    }
}

#[derive(sqlx::FromRow)]
struct BanRow {
    id: String,
    kind: String,
    value_hash: String,
    reason: String,
    note: Option<String>,
    user_id: Option<String>,
    action_id: Option<String>,
    actor_id: Option<String>,
    created_at: DateTime<Utc>,
}

impl From<BanRow> for BanEntry {
    fn from(r: BanRow) -> Self {
        Self {
            id: r.id,
            kind: r.kind,
            value_hash: r.value_hash,
            reason: r.reason,
            note: r.note,
            user_id: r.user_id,
            action_id: r.action_id,
            actor_id: r.actor_id,
            created_at: r.created_at,
        }
    }
}

const ACTION_COLUMNS: &str = "id::text, user_id::text, type, reason, note, expires_at, \
     actor_id::text, report_id::text, acknowledged_at, created_at";
const BAN_COLUMNS: &str = "id::text, kind, value_hash, reason, note, user_id::text, \
     action_id::text, actor_id::text, created_at";

async fn exec(conn: Conn<'_>, q: Query<'_, sqlx::Postgres, PgArguments>) -> Result<u64, DbError> {
    let mut guard = conn.acquire().await?;
    Ok(q.execute(&mut *guard)
        .await
        .map_err(DbError::from_sqlx)?
        .rows_affected())
}

async fn all<'q, T>(
    conn: Conn<'_>,
    q: QueryAs<'q, sqlx::Postgres, T, PgArguments>,
) -> Result<Vec<T>, DbError>
where
    T: for<'r> sqlx::FromRow<'r, PgRow> + Send + Unpin,
{
    let mut guard = conn.acquire().await?;
    q.fetch_all(&mut *guard).await.map_err(DbError::from_sqlx)
}

#[async_trait]
impl Repository for PgStore {
    async fn create_action(&self, conn: Conn<'_>, a: &Action) -> Result<(), DbError> {
        exec(
            conn,
            sqlx::query(
                "INSERT INTO moderation_actions (id, user_id, type, reason, note, expires_at, \
                 actor_id, report_id, acknowledged_at, created_at) \
                 VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::uuid, $8::uuid, $9, $10)",
            )
            .bind(&a.id)
            .bind(&a.user_id)
            .bind(&a.r#type)
            .bind(&a.reason)
            .bind(&a.note)
            .bind(a.expires_at)
            .bind(&a.actor_id)
            .bind(&a.report_id)
            .bind(a.acknowledged_at)
            .bind(a.created_at),
        )
        .await?;
        Ok(())
    }

    async fn actions_of(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        limit: i64,
    ) -> Result<Vec<Action>, DbError> {
        let sql = format!(
            "SELECT {ACTION_COLUMNS} FROM moderation_actions WHERE user_id = $1::uuid \
             ORDER BY created_at DESC LIMIT $2"
        );
        let rows: Vec<ActionRow> =
            all(conn, sqlx::query_as(&sql).bind(user_id).bind(limit)).await?;
        Ok(rows.into_iter().map(Into::into).collect())
    }

    async fn notices(&self, conn: Conn<'_>, user_id: &str) -> Result<Vec<Action>, DbError> {
        let sql = format!(
            "SELECT {ACTION_COLUMNS} FROM moderation_actions WHERE user_id = $1::uuid \
             AND type = 'WARN' AND acknowledged_at IS NULL ORDER BY created_at ASC"
        );
        let rows: Vec<ActionRow> = all(conn, sqlx::query_as(&sql).bind(user_id)).await?;
        Ok(rows.into_iter().map(Into::into).collect())
    }

    async fn acknowledge(
        &self,
        conn: Conn<'_>,
        user_id: &str,
        action_id: &str,
        at: DateTime<Utc>,
    ) -> Result<(), DbError> {
        exec(
            conn,
            sqlx::query(
                "UPDATE moderation_actions SET acknowledged_at = $3 WHERE id = $2::uuid \
                 AND user_id = $1::uuid AND type = 'WARN' AND acknowledged_at IS NULL",
            )
            .bind(user_id)
            .bind(action_id)
            .bind(at),
        )
        .await?;
        Ok(())
    }

    async fn latest_suspend_id(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<Option<String>, DbError> {
        Ok(first(
            conn,
            sqlx::query_as::<_, (String,)>(
                "SELECT id::text FROM moderation_actions WHERE user_id = $1::uuid \
                 AND type = 'SUSPEND' ORDER BY created_at DESC LIMIT 1",
            )
            .bind(user_id),
        )
        .await?
        .map(|r| r.0))
    }

    async fn banned_between(
        &self,
        conn: Conn<'_>,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<Vec<String>, DbError> {
        Ok(all(
            conn,
            sqlx::query_as::<_, (String,)>(
                "SELECT user_id::text FROM moderation_actions WHERE type = 'BAN' \
                 AND created_at >= $1 AND created_at < $2",
            )
            .bind(start)
            .bind(end),
        )
        .await?
        .into_iter()
        .map(|r| r.0)
        .collect())
    }

    async fn insert_ban_entries(&self, conn: Conn<'_>, rows: &[BanEntry]) -> Result<u64, DbError> {
        let mut guard = conn.acquire().await?;
        let mut n = 0;
        for r in rows {
            n += sqlx::query(
                "INSERT INTO ban_entries (id, kind, value_hash, reason, note, user_id, \
                 action_id, actor_id, created_at) \
                 VALUES ($1::uuid, $2, $3, $4, $5, $6::uuid, $7::uuid, $8::uuid, $9) \
                 ON CONFLICT DO NOTHING",
            )
            .bind(&r.id)
            .bind(&r.kind)
            .bind(&r.value_hash)
            .bind(&r.reason)
            .bind(&r.note)
            .bind(&r.user_id)
            .bind(&r.action_id)
            .bind(&r.actor_id)
            .bind(r.created_at)
            .execute(&mut *guard)
            .await
            .map_err(DbError::from_sqlx)?
            .rows_affected();
        }
        Ok(n)
    }

    async fn delete_ban_entries_of_bans(
        &self,
        conn: Conn<'_>,
        user_id: &str,
    ) -> Result<u64, DbError> {
        exec(
            conn,
            sqlx::query(
                "DELETE FROM ban_entries WHERE user_id = $1::uuid AND action_id IS NOT NULL \
                 AND reason <> $2 AND action_id IN \
                 (SELECT id FROM moderation_actions WHERE type = 'BAN')",
            )
            .bind(user_id)
            .bind(crate::domain::UNAPPEALABLE_REASON),
        )
        .await
    }

    async fn find_ban_entry(
        &self,
        conn: Conn<'_>,
        hashes: &[String],
    ) -> Result<Option<BanEntry>, DbError> {
        let sql = format!(
            "SELECT {BAN_COLUMNS} FROM ban_entries WHERE value_hash = ANY($1) \
             ORDER BY created_at ASC LIMIT 1"
        );
        Ok(first(
            conn,
            sqlx::query_as::<_, BanRow>(&sql).bind(hashes.to_vec()),
        )
        .await?
        .map(Into::into))
    }

    async fn ban_entries(
        &self,
        conn: Conn<'_>,
        after: Option<(DateTime<Utc>, String)>,
        limit: i64,
    ) -> Result<Vec<BanEntry>, DbError> {
        let rows: Vec<BanRow> = match after {
            Some((at, id)) => {
                let sql = format!(
                    "SELECT {BAN_COLUMNS} FROM ban_entries \
                     WHERE (created_at, id) < ($1, $2::uuid) \
                     ORDER BY created_at DESC, id DESC LIMIT $3"
                );
                all(conn, sqlx::query_as(&sql).bind(at).bind(id).bind(limit)).await?
            }
            None => {
                let sql = format!(
                    "SELECT {BAN_COLUMNS} FROM ban_entries \
                     ORDER BY created_at DESC, id DESC LIMIT $1"
                );
                all(conn, sqlx::query_as(&sql).bind(limit)).await?
            }
        };
        Ok(rows.into_iter().map(Into::into).collect())
    }

    async fn ban_entry_by_hash(
        &self,
        conn: Conn<'_>,
        hash: &str,
    ) -> Result<Option<BanEntry>, DbError> {
        let sql = format!("SELECT {BAN_COLUMNS} FROM ban_entries WHERE value_hash = $1");
        Ok(first(conn, sqlx::query_as::<_, BanRow>(&sql).bind(hash))
            .await?
            .map(Into::into))
    }

    async fn ban_entry_by_id(&self, conn: Conn<'_>, id: &str) -> Result<Option<BanEntry>, DbError> {
        let sql = format!("SELECT {BAN_COLUMNS} FROM ban_entries WHERE id = $1::uuid");
        Ok(first(conn, sqlx::query_as::<_, BanRow>(&sql).bind(id))
            .await?
            .map(Into::into))
    }

    async fn delete_ban_entry(&self, conn: Conn<'_>, id: &str) -> Result<(), DbError> {
        exec(
            conn,
            sqlx::query("DELETE FROM ban_entries WHERE id = $1::uuid").bind(id),
        )
        .await?;
        Ok(())
    }
}
