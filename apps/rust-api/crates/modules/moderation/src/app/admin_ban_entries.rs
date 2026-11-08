//! `adminBanEntries` (Go `biz/ban_list.go`, MOD-22): the ban list, newest first.

use std::collections::HashMap;

use chrono::{DateTime, Utc};
use rb_kernel_core::paging::{self, PageInput};
use rb_kernel_core::{AppError, Page};
use serde::{Deserialize, Serialize};

use super::UseCases;
use crate::domain::BanEntry;
use crate::domain::ban;

/// A ban entry as staff see it: the hash prefix and the actor's email, never the value.
#[derive(Debug, Clone, PartialEq)]
pub struct BanEntryView {
    pub entry: BanEntry,
    pub hash_prefix: String,
    pub actor_email: Option<String>,
}

pub type BanEntriesPage = Page<BanEntryView>;

#[derive(Serialize, Deserialize)]
struct Cursor {
    #[serde(rename = "At")]
    at: DateTime<Utc>,
    #[serde(rename = "ID")]
    id: String,
}

impl UseCases {
    pub(super) fn ban_view(
        &self,
        entry: BanEntry,
        emails: &HashMap<String, String>,
    ) -> BanEntryView {
        BanEntryView {
            hash_prefix: ban::prefix(&entry.value_hash),
            actor_email: entry.actor_id.as_ref().and_then(|a| emails.get(a)).cloned(),
            entry,
        }
    }

    pub(super) async fn ban_views(
        &self,
        entries: Vec<BanEntry>,
    ) -> Result<Vec<BanEntryView>, AppError> {
        let actors: Vec<String> = entries.iter().filter_map(|e| e.actor_id.clone()).collect();
        let emails = if actors.is_empty() {
            HashMap::new()
        } else {
            self.consumers.staff.emails(&actors).await?
        };
        Ok(entries
            .into_iter()
            .map(|e| self.ban_view(e, &emails))
            .collect())
    }

    /// One page of the list.
    pub async fn admin_ban_entries(&self, input: PageInput) -> Result<BanEntriesPage, AppError> {
        let after = match input.after() {
            Some(c) => {
                let c: Cursor = paging::decode(c)?;
                Some((c.at, c.id))
            }
            None => None,
        };
        let rows = self
            .repo
            .ban_entries(self.db.conn(), after, input.fetch_limit() as i64)
            .await?;
        let page = paging::build(rows, &input, |e| Cursor {
            at: e.created_at,
            id: e.id.clone(),
        })?;
        Ok(Page {
            data: self.ban_views(page.data).await?,
            page_info: page.page_info,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: newest first on (created_at, id), INVALID_CURSOR, actor email"]
    fn admin_ban_entries_rules() {}
}
