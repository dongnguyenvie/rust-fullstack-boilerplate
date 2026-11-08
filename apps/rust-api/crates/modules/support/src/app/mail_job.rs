use rb_infra_queue::{JobError, JobResult};

use super::UseCases;
use crate::domain::jobs::MailPayload;

impl UseCases {
    /// The run of `support.mail`: sends the mail of one job. Delivery is at least once (ENG-485); a
    /// send failure is retried.
    pub async fn run_mail(&self, payload: MailPayload) -> JobResult {
        self.mail
            .send(&payload.template, &payload.to, &payload.data)
            .await
            .map_err(|e| JobError::retry(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: run_mail sends the template of the payload and retries a send failure"]
    fn mail_job() {}
}
