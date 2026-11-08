//! `adminCampaignAudience` (Go `biz/audience_size.go`, MKT-8): the members a segment would reach
//! right now.

use rb_kernel_core::AppError;
use rb_kernel_core::enums::CampaignSegment;

use super::UseCases;

impl UseCases {
    /// Counts the segment.
    pub async fn admin_campaign_audience(
        &self,
        segment: CampaignSegment,
    ) -> Result<usize, AppError> {
        self.audience_count(segment).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: the count equals the sum of the eligible pages of the segment"]
    fn audience_size_rules() {}
}
