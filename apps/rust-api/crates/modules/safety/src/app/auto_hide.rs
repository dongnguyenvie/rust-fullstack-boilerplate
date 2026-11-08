//! The auto-hide (Go `biz/auto_hide.go`): SAF-16 (underage hides at once) and SAF-18 (3 distinct
//! trusted reporters in 30 days). Low-trust reports trigger neither (SAF-36).

use chrono::Duration;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::{MemberStatus, ModerationPriority, ReportReason, UserFlagType};
use rb_mod_safety_port::AutoHidden;
use serde_json::json;

use super::UseCases;
use crate::domain::Report;
use crate::domain::constants::{
    AUTO_HIDE_REPORTERS, AUTO_HIDE_REPORTS, AUTO_HIDE_UNDERAGE, AUTO_HIDE_WINDOW,
};

impl UseCases {
    /// Evaluates a filed report.
    pub(super) async fn auto_hide(&self, r: &Report, reason: ReportReason) -> Result<(), AppError> {
        if r.is_low_trust {
            return Ok(());
        }
        if reason == ReportReason::Underage {
            return self.hide(&r.reported_id, AUTO_HIDE_UNDERAGE).await;
        }
        let since = self.clock.now() - Duration::from_std(AUTO_HIDE_WINDOW).unwrap_or_default();
        let n = self
            .core
            .repo()
            .trusted_open_reporters(self.db.conn(), &r.reported_id, since)
            .await?;
        if n >= AUTO_HIDE_REPORTERS {
            return self.hide(&r.reported_id, AUTO_HIDE_REPORTS).await;
        }
        Ok(())
    }

    /// SAF-20 / SAF-23 / SAF-37: ACTIVE -> HIDDEN (a paused member stays paused; the open flag
    /// keeps them out of the member directory), an urgent AUTO_HIDDEN flag and every open report
    /// raised.
    async fn hide(&self, user_id: &str, reason: &str) -> Result<(), AppError> {
        let repo = self.core.repo();
        let mut tx = self.db.begin().await?;
        let already = repo
            .has_open_flag(tx.conn(), user_id, UserFlagType::AutoHidden.as_str())
            .await?;
        self.consumers
            .members
            .transition_status(
                tx.conn(),
                user_id,
                MemberStatus::Active.as_str(),
                MemberStatus::Hidden.as_str(),
            )
            .await?;
        repo.raise_open_reports_to_urgent(tx.conn(), user_id, self.clock.now())
            .await?;
        if already {
            tx.commit().await?;
            return Ok(());
        }
        self.core
            .raise_flag_in(
                &mut tx,
                user_id,
                UserFlagType::AutoHidden.as_str(),
                ModerationPriority::Urgent.as_str(),
                Some(json!({ "reason": reason })),
            )
            .await?;
        self.publish_auto_hidden(
            &mut tx,
            &AutoHidden {
                user_id: user_id.to_owned(),
                reason: reason.to_owned(),
            },
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: underage hides at once; 3 distinct trusted reporters in 30 days hide; low-trust reports trigger neither; the flag, the status move and safety.autoHidden commit together"]
    fn auto_hide_rules() {}
}
