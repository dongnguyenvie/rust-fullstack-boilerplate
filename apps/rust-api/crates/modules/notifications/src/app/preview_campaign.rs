//! `adminCampaignPreview` (Go `biz/preview_campaign.go`, MKT-13): renders a campaign without
//! sending it.

use rb_kernel_core::AppError;

use super::UseCases;
use super::campaign_props::campaign_props;
use super::unsubscribe::sign_unsubscribe_token;

/// The rendered email in one locale.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CampaignPreview {
    pub subject: String,
    pub html: String,
}

impl UseCases {
    /// Renders the campaign in `locale`.
    pub async fn admin_campaign_preview(
        &self,
        id: &str,
        locale: &str,
    ) -> Result<CampaignPreview, AppError> {
        let c = self.find_campaign(id).await?;
        let token =
            sign_unsubscribe_token(&self.marketing.unsubscribe_secret, &format!("test-{id}"));
        let r = self
            .mail
            .renderer()
            .render(
                "marketing-campaign",
                &campaign_props(&self.marketing, &c, locale, "", &token),
            )
            .map_err(AppError::internal)?;
        Ok(CampaignPreview {
            subject: r.subject,
            html: r.html,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: renders the marketing-campaign template in en and vi with an inert test token, an unknown campaign is CAMPAIGN_NOT_FOUND"]
    fn preview_campaign_rules() {}
}
