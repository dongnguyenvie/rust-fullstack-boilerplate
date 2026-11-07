use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;

use super::UseCases;

/// One signed-in device of the member (Go `MemberSession`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MemberSession {
    pub id: String,
    pub device_id: String,
    pub device_name: Option<String>,
    pub platform: String,
    pub last_used_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub is_current: bool,
}

impl UseCases {
    /// The member's live sessions, most recently used first, the caller's marked current (Go
    /// `MySessions`, ACC-33).
    pub async fn my_sessions(
        &self,
        user_id: &str,
        current_session_id: &str,
    ) -> Result<Vec<MemberSession>, AppError> {
        let rows = self
            .repo
            .list_active_sessions(self.db.conn(), user_id, self.clock.now())
            .await?;
        Ok(rows
            .into_iter()
            .map(|r| MemberSession {
                is_current: r.id == current_session_id,
                id: r.id,
                device_id: r.device_id,
                device_name: r.device_name,
                platform: r.platform,
                last_used_at: r.last_used_at,
                created_at: r.created_at,
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: mySessions marks only the caller's session current"]
    fn my_sessions_rules() {}
}
