use rb_kernel_core::AppError;

use super::UseCases;
use crate::domain::{Me, admin_not_found};

impl UseCases {
    /// Role and permissions of the signed-in account for the UI; the server checks every call
    /// regardless (Go `GetMe.Run`).
    pub async fn admin_me(&self, admin_id: &str) -> Result<Me, AppError> {
        match self.repo.account(self.db.conn(), admin_id).await? {
            Some(a) => Ok(Me::of(&a)),
            None => Err(admin_not_found()),
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: adminMe returns the role's permissions in Go's order, totpEnabled and mustChangePassword"]
    fn admin_me_rules() {}
}
