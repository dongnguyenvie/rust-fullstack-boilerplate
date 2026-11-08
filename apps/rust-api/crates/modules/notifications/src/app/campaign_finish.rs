//! Marks a campaign SENT once nothing is queued; the dispatch and the sends share it (Go
//! `biz/campaign_finish.go`).

use rb_infra_queue::JobError;
use rb_kernel_core::enums::CampaignStatus;

use super::UseCases;
use super::campaign::Transition;
use super::retry;

impl UseCases {
    pub(super) async fn finish_if_done(&self, campaign_id: &str) -> Result<(), JobError> {
        let queued = self
            .deliveries
            .count_queued(self.db.conn(), campaign_id)
            .await
            .map_err(retry)?;
        if queued > 0 {
            return Ok(());
        }
        let now = self.clock.now();
        self.campaigns
            .transition(
                self.db.conn(),
                campaign_id,
                CampaignStatus::Sending,
                &Transition {
                    to: CampaignStatus::Sent,
                    scheduled_at: None,
                    dispatch_job_id: None,
                    finished_at: Some(now),
                    now,
                },
            )
            .await
            .map_err(retry)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: SENT with finished_at once no delivery is QUEUED, nothing while one is, a campaign not SENDING is left alone"]
    fn campaign_finish_rules() {}
}
