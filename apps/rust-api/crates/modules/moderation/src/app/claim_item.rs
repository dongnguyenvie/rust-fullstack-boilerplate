//! `adminClaimQueueItem` (Go `biz/claim_item.go`, MOD-12): takes or refreshes the caller's claim for
//! another 30 minutes.

use chrono::Duration;
use rb_kernel_core::{AppError, codes};

use super::claims::claimed;
use super::reports::is_open;
use super::{Claim, UseCases};
use crate::domain::CLAIM_TTL;

impl UseCases {
    /// The claim; `CLAIMED` when someone else holds a live one.
    pub async fn admin_claim_queue_item(
        &self,
        moderator_id: &str,
        item_type: &str,
        item_id: &str,
    ) -> Result<Claim, AppError> {
        // The open state of the item: reports are safety's.
        let report = self
            .consumers
            .reports
            .report(self.db.conn(), item_id)
            .await?
            .ok_or_else(|| AppError::not_found(""))?;
        if !is_open(&report.status) {
            return Err(AppError::conflict(codes::ALREADY_RESOLVED, ""));
        }
        let now = self.clock.now();
        let ttl = Duration::from_std(CLAIM_TTL).unwrap_or_else(|_| Duration::minutes(30));
        let taken = self
            .repo
            .take_claim(
                self.db.conn(),
                item_type,
                item_id,
                moderator_id,
                now + ttl,
                now,
            )
            .await?;
        let mut claims = self
            .claims_for(self.db.conn(), item_type, &[item_id.to_owned()])
            .await?;
        match (taken, claims.remove(item_id)) {
            (true, Some(c)) => Ok(c),
            (_, held) => Err(claimed(held.as_ref().map_or("", |c| &c.moderator_name))),
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: claim takes 30 minutes, refreshes the own claim, CLAIMED for another's live one, 404, ALREADY_RESOLVED"]
    fn admin_claim_queue_item_rules() {}
}
