//! The provider the safety module reads members through (Go `port.SafetyReads`, SAF-1, SAF-13,
//! SAF-49). It answers in the DTOs of `rb_mod_users_port`; RB-7.2 adapts it to the trait safety
//! declares.

use std::sync::Arc;

use rb_kernel_core::AppError;
use rb_mod_users_port::safety::{Account, SafetyIdentities};

use super::UseCases;
use crate::domain::User;

/// Gives the safety module the accounts and identities of members.
pub struct SafetyReadsProvider {
    cases: Arc<UseCases>,
}

/// The account of a row (Go `toAccount`).
fn to_account(u: User) -> Account {
    Account {
        id: u.id,
        status: u.status,
        first_name: u.first_name,
        last_active_at: u.last_active_at,
        locale: u.locale,
        suspended_until: u.suspended_until,
        onboarding_done: u.onboarding_completed_at.is_some(),
        purged: u.purged_at.is_some(),
    }
}

/// The ban-list form of an address (ACC-73): lower case, a `+tag` dropped, gmail dots dropped.
fn canonical_email(raw: &str) -> String {
    let lower = raw.trim().to_lowercase();
    let (local, domain) = lower.split_once('@').unwrap_or((lower.as_str(), ""));
    let mut name = local.split('+').next().unwrap_or("").to_string();
    let mut domain = domain.to_string();
    if domain == "gmail.com" || domain == "googlemail.com" {
        domain = "gmail.com".to_string();
        name = name.replace('.', "");
    }
    format!("{name}@{domain}")
}

impl SafetyReadsProvider {
    pub(crate) fn new(cases: Arc<UseCases>) -> Self {
        Self { cases }
    }

    /// True for an account that is not purged.
    pub async fn exists(&self, id: &str) -> Result<bool, AppError> {
        let row = self.cases.repo.find_user(self.cases.db.conn(), id).await?;
        Ok(row.is_some_and(|u| u.purged_at.is_none()))
    }

    /// The accounts among `ids` a past contact still shows: SUSPENDED, BANNED and DELETED members are
    /// absent (SAF-13). One query, in no set order.
    pub async fn shown(&self, ids: &[String]) -> Result<Vec<Account>, AppError> {
        let rows = self
            .cases
            .repo
            .find_users(self.cases.db.conn(), ids)
            .await?;
        Ok(rows
            .into_iter()
            .filter(|u| !matches!(u.status.as_str(), "SUSPENDED" | "BANNED" | "DELETED"))
            .map(to_account)
            .collect())
    }

    /// The member's phone and email identities.
    pub async fn identities(&self, id: &str) -> Result<SafetyIdentities, AppError> {
        let Some(u) = self.cases.repo.find_user(self.cases.db.conn(), id).await? else {
            return Ok(SafetyIdentities::default());
        };
        // TODO(RB-3.6): the phone and subject identities live in the auth module's `identities`
        // rows; until RB-3.6 provides them through a port, only the account email is listed here.
        let mut out = SafetyIdentities::default();
        if u.email.contains('@') && !u.email.ends_with(".invalid") {
            out.emails.push(canonical_email(&u.email));
        }
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: shown leaves SUSPENDED, BANNED and DELETED members out; identities lists the canonical email"]
    fn safety_reads_repo() {}
}
