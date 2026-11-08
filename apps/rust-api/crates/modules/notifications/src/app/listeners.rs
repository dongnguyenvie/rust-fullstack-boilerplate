//! The listeners of the module (Go `biz/on_signed_out.go`, `on_user_gone.go`,
//! `on_user_purged.go`). Deletes are idempotent, so a redelivery is harmless.

use rb_infra_queue::JobResult;

use super::{UseCases, retry};

impl UseCases {
    /// `auth.signedOut`: drops the tokens of that device (all of them when no device is named).
    pub async fn on_signed_out(&self, user_id: &str, device_id: &str) -> JobResult {
        let device = (!device_id.is_empty()).then_some(device_id);
        self.repo
            .delete_tokens(self.db.conn(), user_id, device)
            .await
            .map_err(retry)
    }

    /// `auth.signedOutEverywhere`, `users.deleted`: drops every token of the member.
    pub async fn on_user_gone(&self, user_id: &str) -> JobResult {
        self.repo
            .delete_tokens(self.db.conn(), user_id, None)
            .await
            .map_err(retry)
    }

    /// `users.purged`: drops the tokens, the toggles and the marketing rows (MKT-6).
    pub async fn on_user_purged(&self, user_id: &str) -> JobResult {
        self.on_user_gone(user_id).await?;
        self.consents
            .delete_user_marketing(self.db.conn(), user_id)
            .await
            .map_err(retry)?;
        self.repo
            .delete_preferences(self.db.conn(), user_id)
            .await
            .map_err(retry)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): job: signedOut drops one device's tokens, signedOutEverywhere and users.deleted all tokens, users.purged tokens and preferences; a redelivery is a no-op"]
    fn listeners_delete() {}
}
