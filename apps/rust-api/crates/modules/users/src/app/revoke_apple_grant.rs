use rb_infra_queue::JobResult;

use super::UseCases;
use super::purge_account::retry;
use crate::domain::jobs::RevokeAppleGrantPayload;

impl UseCases {
    /// The run of `users.revoke-apple-grant`: gives the grant back to Apple (ACC-63). A failure is
    /// retried with the job's backoff.
    pub async fn run_revoke_apple_grant(&self, payload: RevokeAppleGrantPayload) -> JobResult {
        self.consumers
            .accounts
            .revoke_apple_grant(&payload.refresh_token_enc, &payload.client_id)
            .await
            .map_err(retry)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: run_revoke_apple_grant calls the auth provider and retries on its error"]
    fn revoke_apple_grant_job() {}
}
