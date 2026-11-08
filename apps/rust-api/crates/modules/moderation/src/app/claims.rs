//! The moderators' live holds on queue items (Go `biz/claims.go`, MOD-12), shared by the queues and
//! the report resolution.

use std::collections::HashMap;

use chrono::{DateTime, Utc};
use rb_kernel_core::{AppError, codes};
use rb_kernel_db::Conn;

use super::UseCases;

/// A moderator's hold on a queue item (MOD-12).
#[derive(Debug, Clone, PartialEq)]
pub struct Claim {
    pub item_type: String,
    pub item_id: String,
    pub moderator_id: String,
    /// The staff account's email: admin accounts carry no name.
    pub moderator_name: String,
    pub claimed_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// `CLAIMED`: another moderator holds the item.
pub(super) fn claimed(holder: &str) -> AppError {
    AppError::conflict(codes::CLAIMED, format!("being reviewed by {holder}"))
}

impl UseCases {
    /// Refuses a decision on an item someone else holds a live claim on.
    pub(super) async fn assert_free(
        &self,
        conn: Conn<'_>,
        moderator_id: &str,
        item_type: &str,
        item_ids: &[String],
    ) -> Result<(), AppError> {
        if item_ids.is_empty() {
            return Ok(());
        }
        let rows = self
            .repo
            .live_claims(conn, item_type, item_ids, self.clock.now())
            .await?;
        if let Some(r) = rows.iter().find(|r| r.moderator_id != moderator_id) {
            let names = self
                .consumers
                .staff
                .emails(std::slice::from_ref(&r.moderator_id))
                .await
                .unwrap_or_default();
            return Err(claimed(
                names.get(&r.moderator_id).map_or("", String::as_str),
            ));
        }
        Ok(())
    }

    /// The live claims on items, by item id, with the holder's name.
    pub(super) async fn claims_for(
        &self,
        conn: Conn<'_>,
        item_type: &str,
        item_ids: &[String],
    ) -> Result<HashMap<String, Claim>, AppError> {
        let mut out = HashMap::new();
        if item_ids.is_empty() {
            return Ok(out);
        }
        let rows = self
            .repo
            .live_claims(conn, item_type, item_ids, self.clock.now())
            .await?;
        if rows.is_empty() {
            return Ok(out);
        }
        let holders: Vec<String> = rows.iter().map(|r| r.moderator_id.clone()).collect();
        let names = self.consumers.staff.emails(&holders).await?;
        for r in rows {
            out.insert(
                r.item_id.clone(),
                Claim {
                    item_type: item_type.to_owned(),
                    moderator_name: names.get(&r.moderator_id).cloned().unwrap_or_default(),
                    item_id: r.item_id,
                    moderator_id: r.moderator_id,
                    claimed_at: r.created_at,
                    expires_at: r.expires_at,
                },
            );
        }
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: assert_free refuses a live claim of another moderator with CLAIMED and the holder's email"]
    fn assert_free_rules() {}
}
