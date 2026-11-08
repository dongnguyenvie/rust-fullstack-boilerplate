//! `adminCancelCampaign` (Go `biz/cancel_campaign.go`, MKT-11): a scheduled campaign goes back to
//! draft; a draft is cancelled for good.

use rb_kernel_core::AppError;
use rb_kernel_core::enums::CampaignStatus;
use serde_json::json;

use super::UseCases;
use super::campaign::{AdminMeta, Transition};
use crate::domain::campaign::{AUDIT_ACTION_CANCEL, CampaignView};
use crate::domain::errors::campaign_not_editable;

impl UseCases {
    /// Cancels the campaign.
    pub async fn admin_cancel_campaign(
        &self,
        actor_id: &str,
        id: &str,
        meta: AdminMeta,
    ) -> Result<CampaignView, AppError> {
        let c = self.find_campaign(id).await?;
        let next = match c.status {
            CampaignStatus::Scheduled => CampaignStatus::Draft,
            CampaignStatus::Draft => CampaignStatus::Cancelled,
            _ => return Err(campaign_not_editable()),
        };
        if let Some(job_id) = &c.dispatch_job_id {
            // The dispatch re-checks the status, so a job that cannot be removed does nothing anyway.
            if let Err(e) = self.jobs.cancel(job_id).await {
                tracing::warn!(campaign = id, error = %e, "campaign job not removed");
            }
        }
        let won = self
            .campaigns
            .transition(
                self.db.conn(),
                id,
                c.status,
                &Transition {
                    to: next,
                    scheduled_at: (next == CampaignStatus::Draft).then_some(None),
                    dispatch_job_id: Some(None),
                    finished_at: None,
                    now: self.clock.now(),
                },
            )
            .await?;
        if !won {
            return Err(campaign_not_editable());
        }
        self.audit_campaign(
            actor_id,
            AUDIT_ACTION_CANCEL,
            id,
            Some(json!({ "status": c.status.as_str() })),
            json!({ "status": next.as_str() }),
            &meta,
        )
        .await;
        self.campaign_view(id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: SCHEDULED goes to DRAFT and clears scheduled_at and the job, DRAFT goes to CANCELLED, SENDING / SENT / CANCELLED are CAMPAIGN_NOT_EDITABLE, the queued dispatch is cancelled"]
    fn cancel_campaign_rules() {}
}
