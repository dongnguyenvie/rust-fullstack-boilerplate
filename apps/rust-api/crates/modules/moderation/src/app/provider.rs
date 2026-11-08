//! The cross-module surface of moderation (Go `port.go`): the ban-list check auth runs, and the
//! reads the console and the metrics adapt (ENG-583).

use std::sync::Arc;

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_db::Db;

use super::Repository;
use crate::domain::ban;

/// An identity to look up on the ban list: any of the values may be empty.
#[derive(Debug, Clone, Default)]
pub struct BanQuery {
    pub email: String,
    pub subject: String,
    pub phone: String,
}

/// The entry an identity matches.
#[derive(Debug, Clone, PartialEq)]
pub struct BanHit {
    pub id: String,
    pub user_id: Option<String>,
    pub action_id: Option<String>,
    pub reason: String,
}

/// Reads of moderation for other modules.
pub struct ModerationProvider {
    repo: Arc<dyn Repository>,
    db: Db,
    secret: Vec<u8>,
}

impl ModerationProvider {
    pub fn new(repo: Arc<dyn Repository>, db: Db, secret: Vec<u8>) -> Self {
        Self { repo, db, secret }
    }

    /// The oldest ban entry matching the identity (MOD-22).
    pub async fn find_ban(&self, q: &BanQuery) -> Result<Option<BanHit>, AppError> {
        let mut hashes = Vec::new();
        if !q.email.trim().is_empty() {
            hashes.push(ban::hash(&self.secret, &ban::canonical_email(&q.email)));
        }
        if !q.subject.is_empty() {
            hashes.push(ban::hash(&self.secret, &q.subject));
        }
        if !q.phone.trim().is_empty() {
            hashes.push(ban::hash(&self.secret, q.phone.trim()));
        }
        if hashes.is_empty() {
            return Ok(None);
        }
        Ok(self
            .repo
            .find_ban_entry(self.db.conn(), &hashes)
            .await?
            .map(|e| BanHit {
                id: e.id,
                user_id: e.user_id,
                action_id: e.action_id,
                reason: e.reason,
            }))
    }

    /// Whether the identity is on the ban list.
    pub async fn is_banned(&self, q: &BanQuery) -> Result<bool, AppError> {
        Ok(self.find_ban(q).await?.is_some())
    }

    /// The members banned in `[start, end)`, one id per BAN action (metric BANS).
    pub async fn banned_between(
        &self,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<Vec<String>, AppError> {
        Ok(self.repo.banned_between(self.db.conn(), start, end).await?)
    }
}
