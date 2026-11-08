//! The member counts of the dashboard metrics (Go `biz/member_metrics.go`, ADM-40..42). The
//! platform split is auth's; `rb_app` composes both in the admin metric source.

use chrono::{DateTime, Utc};
use rb_kernel_core::AppError;
use rb_kernel_db::Db;

use crate::infra::member_metrics as store;

/// DAU / WAU / MAU, sign-ups and onboarding completions.
pub struct MemberMetricsProvider {
    db: Db,
}

impl MemberMetricsProvider {
    pub(crate) fn new(db: Db) -> Self {
        Self { db }
    }

    /// DAU, WAU and MAU of the members last active up to the day starting at `start`.
    pub async fn active_counts(&self, start: DateTime<Utc>) -> Result<(i64, i64, i64), AppError> {
        Ok(store::active_counts(self.db.conn(), start).await?)
    }

    /// The members created in `[start, end)`.
    pub async fn sign_up_ids(
        &self,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<Vec<String>, AppError> {
        Ok(store::sign_up_ids(self.db.conn(), start, end).await?)
    }

    /// The members that finished onboarding in `[start, end)`.
    pub async fn onboarding_completions(
        &self,
        start: DateTime<Utc>,
        end: DateTime<Utc>,
    ) -> Result<i64, AppError> {
        Ok(store::onboarding_completions(self.db.conn(), start, end).await?)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: active_counts windows are 1, 7 and 30 days up to the day start"]
    fn active_counts() {}
}
