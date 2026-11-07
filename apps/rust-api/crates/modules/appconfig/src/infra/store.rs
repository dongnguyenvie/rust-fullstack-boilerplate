use async_trait::async_trait;
use chrono::{DateTime, Utc};
use rb_kernel_core::enums::{LegalDocumentType, Locale};
use rb_kernel_db::{Conn, DbError, first};

use crate::app::Repository;
use crate::domain::{LegalDocument, Settings};

/// Id of the single `app_configs` row.
const ROW_ID: &str = "default";

/// Postgres implementation of [`Repository`]. Stateless: the connection comes in as a [`Conn`].
pub struct PgStore;

/// A row of `app_configs`.
#[derive(sqlx::FromRow)]
struct ConfigRow {
    min_version_ios: Option<String>,
    min_version_android: Option<String>,
    latest_version_ios: Option<String>,
    latest_version_android: Option<String>,
    store_url_ios: Option<String>,
    store_url_android: Option<String>,
    maintenance_enabled: bool,
    maintenance_message_en: Option<String>,
    maintenance_message_vi: Option<String>,
    maintenance_ends_at: Option<DateTime<Utc>>,
    updated_at: DateTime<Utc>,
}

impl From<ConfigRow> for Settings {
    fn from(r: ConfigRow) -> Self {
        Self {
            min_version_ios: r.min_version_ios,
            min_version_android: r.min_version_android,
            latest_version_ios: r.latest_version_ios,
            latest_version_android: r.latest_version_android,
            store_url_ios: r.store_url_ios,
            store_url_android: r.store_url_android,
            maintenance_enabled: r.maintenance_enabled,
            maintenance_message_en: r.maintenance_message_en,
            maintenance_message_vi: r.maintenance_message_vi,
            maintenance_ends_at: r.maintenance_ends_at,
            updated_at: r.updated_at,
        }
    }
}

/// A row of `legal_documents`; `type` and `locale` are plain text in the table.
#[derive(sqlx::FromRow)]
struct LegalRow {
    id: String,
    #[sqlx(rename = "type")]
    doc_type: String,
    locale: String,
    version: String,
    content: String,
    published_at: DateTime<Utc>,
}

fn parse_type(s: &str) -> Option<LegalDocumentType> {
    LegalDocumentType::ALL
        .iter()
        .copied()
        .find(|t| t.as_str() == s)
}

fn parse_locale(s: &str) -> Option<Locale> {
    Locale::ALL.iter().copied().find(|l| l.as_str() == s)
}

impl LegalRow {
    /// A row with a type or locale this build does not know is a decode failure, not a panic.
    fn into_domain(self) -> Result<LegalDocument, DbError> {
        let bad = |what: &str, v: &str| {
            DbError::Other(sqlx::Error::Decode(
                format!("legal_documents.{what}: unknown value {v:?}").into(),
            ))
        };
        Ok(LegalDocument {
            id: self.id,
            doc_type: parse_type(&self.doc_type).ok_or_else(|| bad("type", &self.doc_type))?,
            locale: parse_locale(&self.locale).ok_or_else(|| bad("locale", &self.locale))?,
            version: self.version,
            content: self.content,
            published_at: self.published_at,
        })
    }
}

#[async_trait]
impl Repository for PgStore {
    async fn get_or_create_config(&self, conn: Conn<'_>) -> Result<Settings, DbError> {
        let mut guard = conn.acquire().await?;
        sqlx::query(
            "INSERT INTO app_configs (id, updated_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        )
        .bind(ROW_ID)
        .execute(&mut *guard)
        .await
        .map_err(DbError::from_sqlx)?;
        let row: ConfigRow = sqlx::query_as(
            "SELECT min_version_ios, min_version_android, latest_version_ios, latest_version_android, \
             store_url_ios, store_url_android, maintenance_enabled, maintenance_message_en, \
             maintenance_message_vi, maintenance_ends_at, updated_at \
             FROM app_configs WHERE id = $1",
        )
        .bind(ROW_ID)
        .fetch_one(&mut *guard)
        .await
        .map_err(DbError::from_sqlx)?;
        Ok(row.into())
    }

    async fn latest_legal(
        &self,
        conn: Conn<'_>,
        doc_type: LegalDocumentType,
        locale: Locale,
    ) -> Result<Option<LegalDocument>, DbError> {
        let row: Option<LegalRow> = first(
            conn,
            sqlx::query_as(
                "SELECT id::text AS id, type, locale, version, content, published_at FROM legal_documents \
                 WHERE type = $1 AND locale = $2 ORDER BY published_at DESC LIMIT 1",
            )
            .bind(doc_type.as_str())
            .bind(locale.as_str()),
        )
        .await?;
        row.map(LegalRow::into_domain).transpose()
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: get_or_create_config creates the default row once and reads it back"]
    fn config_row_created_once() {}

    #[test]
    #[ignore = "test ticket: integration: latest_legal returns the newest published_at of a type and locale"]
    fn latest_legal_newest() {}
}
