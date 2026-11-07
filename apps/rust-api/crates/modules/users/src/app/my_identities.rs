use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::AuthProvider;
use rb_mod_auth_port::UserIdentity;

use super::UseCases;

/// One linked sign-in method (Go `biz.MemberIdentity`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MemberIdentity {
    pub id: String,
    pub provider: String,
    pub email: Option<String>,
    /// E.164, the PHONE identity only.
    pub phone: Option<String>,
    pub created_at: DateTime<Utc>,
}

impl From<UserIdentity> for MemberIdentity {
    fn from(r: UserIdentity) -> Self {
        let phone =
            (r.provider == AuthProvider::Phone.as_str()).then(|| r.provider_user_id.clone());
        Self {
            id: r.id,
            provider: r.provider,
            email: r.email,
            phone,
            created_at: r.created_at,
        }
    }
}

impl UseCases {
    /// The member's sign-in methods, oldest first (ACC-20).
    pub async fn my_identities(&self, user_id: &str) -> Result<Vec<MemberIdentity>, AppError> {
        let rows = self
            .consumers
            .accounts
            .identities(self.db.conn(), user_id)
            .await?;
        Ok(rows.into_iter().map(Into::into).collect())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: my_identities lists oldest first and gives the E.164 number only on the PHONE identity"]
    fn my_identities_rules() {}
}
