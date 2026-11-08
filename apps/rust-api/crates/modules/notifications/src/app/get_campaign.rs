//! `adminCampaign` (Go `biz/get_campaign.go`): one campaign with its stats.

use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::campaign::CampaignView;

impl UseCases {
    /// The campaign, or 400 `CAMPAIGN_NOT_FOUND`.
    pub async fn admin_campaign(&self, id: &str) -> Result<CampaignView, AppError> {
        self.campaign_view(id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: an unknown or malformed id is CAMPAIGN_NOT_FOUND, a known one carries its delivery counts"]
    fn get_campaign_rules() {}
}
