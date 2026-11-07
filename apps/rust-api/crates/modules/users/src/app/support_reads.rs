//! The provider the support module reads members through (Go `port.SupportReads`, APP-20). It
//! answers in the DTOs of `rb_mod_users_port`; the RB-5 support phase adapts it to the trait support declares.

use std::collections::HashMap;
use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_mod_users_port::support::SupportMember;

use super::UseCases;

/// Gives the support module the account email and first name of its requesters.
pub struct SupportReadsProvider {
    cases: Arc<UseCases>,
}

impl SupportReadsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// The account email and first name of the users among `ids`, keyed by id. One query.
    pub async fn members(
        &self,
        ids: &[String],
    ) -> Result<HashMap<String, SupportMember>, AppError> {
        let rows = self
            .cases
            .repo
            .find_users(self.cases.db.conn(), ids)
            .await?;
        Ok(rows
            .into_iter()
            .map(|u| {
                let email = (!u.email.is_empty()).then_some(u.email);
                (
                    u.id,
                    SupportMember {
                        email,
                        first_name: u.first_name,
                    },
                )
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: members gives a nil email for an account without one"]
    fn support_members_repo() {}
}
