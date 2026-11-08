//! `setMarketingEmailOptIn` (Go `biz/set_consent.go`, MKT-3): a no-op when the state already
//! matches, so repeated unsubscribes add no history. Unsubscribe and the provider events share it.

use rb_kernel_core::enums::MarketingConsentSource;
use rb_kernel_core::{AppError, ids};

use super::UseCases;
use super::get_consent::{Consent, ConsentEvent, ConsentState};

/// The client of a request, for the consent history (Go `biz.Meta`).
#[derive(Debug, Clone, Default)]
pub struct Meta {
    pub ip: String,
    pub user_agent: String,
}

impl UseCases {
    /// Sets the consent and returns the state after.
    pub async fn set_marketing_consent(
        &self,
        user_id: &str,
        opt_in: bool,
        source: MarketingConsentSource,
        meta: &Meta,
    ) -> Result<ConsentState, AppError> {
        let cur = self.consents.consent(self.db.conn(), user_id).await?;
        let unchanged = match &cur {
            Some(c) => c.opt_in == opt_in,
            None => !opt_in,
        };
        if unchanged {
            return self.marketing_consent(user_id).await;
        }
        let now = self.clock.now();
        let event = ConsentEvent {
            id: ids::new_string(),
            user_id: user_id.to_owned(),
            opt_in,
            source: source.as_str().to_owned(),
            ip: (!meta.ip.is_empty()).then(|| meta.ip.clone()),
            user_agent: (!meta.user_agent.is_empty()).then(|| meta.user_agent.clone()),
            created_at: now,
        };
        let consent = Consent {
            user_id: user_id.to_owned(),
            opt_in,
            source: source.as_str().to_owned(),
            changed_at: now,
        };
        let mut tx = self.db.begin().await?;
        self.consents
            .save_consent(tx.conn(), &consent, &event)
            .await?;
        tx.commit().await?;
        self.marketing_consent(user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): repo: set_marketing_consent writes the row and one event, is a no-op when the state matches (also first opt-out), stores ip and user agent only when set"]
    fn set_marketing_consent_repo() {}
}
