//! The session read the subscriptions module consumes (Go `SubscriptionsReads`, SUB-35); RB-7.8
//! adapts it.

use std::sync::Arc;

use rb_kernel_core::AppError;

use super::UseCases;

/// Whether two members shared a device.
pub struct SubscriptionsReadsProvider {
    cases: Arc<UseCases>,
}

impl SubscriptionsReadsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// Whether the two members were ever signed in on the same device id.
    pub async fn shares_device(&self, a: &str, b: &str) -> Result<bool, AppError> {
        Ok(self
            .cases
            .repo
            .shares_device(self.cases.db.conn(), a, b)
            .await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: shares_device is true only when both members used one device id"]
    fn shares_device() {}
}
