//! The run of `notifications.receipts` (Go `biz/check_receipts.go`, NTF-10): disables the tokens
//! Expo reports as dead.

use std::collections::HashMap;

use rb_infra_push::ERROR_DEVICE_NOT_REGISTERED;
use rb_infra_queue::{JobError, JobResult};

use super::{UseCases, retry};
use crate::domain::jobs::ReceiptsPayload;

impl UseCases {
    pub async fn run_receipts(&self, r: ReceiptsPayload) -> JobResult {
        let ids: Vec<String> = r.tickets.iter().map(|t| t.id.clone()).collect();
        let token_of: HashMap<&str, &str> = r
            .tickets
            .iter()
            .map(|t| (t.id.as_str(), t.token.as_str()))
            .collect();
        let receipts = self
            .push
            .receipts(&ids)
            .await
            .map_err(|e| JobError::retry(e.to_string()))?;
        let mut dead = Vec::new();
        for (id, rc) in receipts {
            if rc.ok {
                continue;
            }
            if rc.error == ERROR_DEVICE_NOT_REGISTERED {
                dead.push(
                    token_of
                        .get(id.as_str())
                        .copied()
                        .unwrap_or_default()
                        .to_owned(),
                );
            } else {
                tracing::warn!(error = %rc.error, message = %rc.message, "expo push receipt error");
            }
        }
        if dead.is_empty() {
            return Ok(());
        }
        self.repo
            .disable_tokens(self.db.conn(), &dead, self.clock.now())
            .await
            .map_err(retry)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): job: run_receipts disables the tokens of DeviceNotRegistered receipts, logs other errors, retries a failed fetch"]
    fn run_receipts_job() {}
}
