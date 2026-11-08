use rb_kernel_core::AppError;

use super::{Row, UseCases};

impl UseCases {
    /// One request for the admin console with its requester and screenshot URL (APP-20).
    pub async fn admin_support_request(&self, id: &str) -> Result<Row, AppError> {
        self.load_row(id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: adminSupportRequest answers 404 for an unknown id"]
    fn admin_support_request_rules() {}
}
