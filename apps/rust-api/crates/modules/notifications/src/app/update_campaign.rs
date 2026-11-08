//! `adminUpdateCampaign` (Go `biz/update_campaign.go`, MKT-7): changes the content of a DRAFT; the
//! whole content is sent again.

use rb_kernel_core::AppError;
use serde_json::json;

use super::UseCases;
use super::campaign::{AdminMeta, name_and_segment};
use crate::domain::campaign::{AUDIT_ACTION_UPDATE, CampaignContent, CampaignView};
use crate::domain::errors::campaign_not_editable;

impl UseCases {
    /// Saves the content and returns the campaign.
    pub async fn admin_update_campaign(
        &self,
        actor_id: &str,
        id: &str,
        content: CampaignContent,
        meta: AdminMeta,
    ) -> Result<CampaignView, AppError> {
        let current = self.find_campaign(id).await?;
        let c = content.trimmed();
        let saved = self
            .campaigns
            .update_content_if_draft(self.db.conn(), id, &c, self.clock.now())
            .await?;
        if !saved {
            return Err(campaign_not_editable());
        }
        self.audit_campaign(
            actor_id,
            AUDIT_ACTION_UPDATE,
            id,
            Some(name_and_segment(&current.name, current.segment)),
            json!({ "name": c.name, "segment": c.segment.as_str() }),
            &meta,
        )
        .await;
        self.campaign_view(id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: a non-draft campaign is CAMPAIGN_NOT_EDITABLE, a draft keeps its status and takes the trimmed content, audit campaign.update has before and after"]
    fn update_campaign_rules() {}
}
