use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::MemberStatus;

use super::UseCases;
use crate::domain::{OnboardingStatus, User, contact_email, not_found, onboarding_status};

/// The signed-in member's own account (Go `biz.Me`).
#[derive(Debug, Clone, PartialEq)]
pub struct Me {
    pub id: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub status: String,
    pub first_name: Option<String>,
    pub time_zone: String,
    pub locale: String,
    pub onboarding_completed_at: Option<DateTime<Utc>>,
    pub onboarding: OnboardingStatus,
}

impl Me {
    pub(super) fn of(u: &User) -> Self {
        Self {
            id: u.id.clone(),
            email: contact_email(u).map(str::to_owned),
            phone: u.phone.clone(),
            status: u.status.clone(),
            first_name: u.first_name.clone(),
            time_zone: u.time_zone.clone(),
            locale: u.locale.clone(),
            onboarding_completed_at: u.onboarding_completed_at,
            onboarding: onboarding_status(u),
        }
    }
}

impl UseCases {
    /// The member with its onboarding status (ACC-180).
    pub async fn me(&self, user_id: &str) -> Result<Me, AppError> {
        Ok(Me::of(&self.own_row(user_id).await?))
    }

    /// The caller's own row; a deleted or purged account answers NOT_FOUND.
    pub(super) async fn own_row(&self, user_id: &str) -> Result<User, AppError> {
        match self.repo.find_user(self.db.conn(), user_id).await? {
            Some(u) if u.status != MemberStatus::Deleted.as_str() => Ok(u),
            _ => Err(not_found()),
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: me hides a placeholder email and answers NOT_FOUND for a deleted member"]
    fn me_rules() {}
}
