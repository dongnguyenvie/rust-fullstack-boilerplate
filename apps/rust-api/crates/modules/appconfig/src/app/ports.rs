//! What the use cases need from storage. The trait speaks `rb_kernel_db::Conn` (the pool or the
//! open transaction) and `DbError`, never a sqlx type, so it stays object safe and testable with
//! a fake (RB-1 Decisions).

use async_trait::async_trait;
use rb_kernel_core::enums::{LegalDocumentType, Locale};
use rb_kernel_db::{Conn, DbError};

use crate::domain::{LegalDocument, Settings};

#[async_trait]
pub trait Repository: Send + Sync {
    /// Reads the settings row, creating it with defaults on first read.
    async fn get_or_create_config(&self, conn: Conn<'_>) -> Result<Settings, DbError>;

    /// The most recently published document of a type and locale.
    async fn latest_legal(
        &self,
        conn: Conn<'_>,
        doc_type: LegalDocumentType,
        locale: Locale,
    ) -> Result<Option<LegalDocument>, DbError>;
}
