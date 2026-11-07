//! The shared step of the three link use cases (Go `biz/link_identity.go`): one identity per
//! provider (ACC-20); already linked to this member is returned as is; linked to another member,
//! or the member has another of the provider: `IDENTITY_IN_USE`; on the ban list: `ACCOUNT_BANNED`
//! (ACC-72).

use rb_kernel_core::AppError;
use rb_kernel_core::enums::{AuthProvider, FacebookTokenKind};
use rb_kernel_core::ids;
use rb_mod_auth_port::{BanListQuery, UserIdentity, VerifiedIdentity};

use super::{MemberIdentity, UseCases};
use crate::domain::{account_banned, canonical_email, not_found, provider_subject};

impl UseCases {
    /// Links an Apple identity; the code is exchanged as on sign-in (ACC-17, ACC-21).
    pub async fn link_apple_identity(
        &self,
        user_id: &str,
        identity_token: &str,
        raw_nonce: &str,
        authorization_code: &str,
    ) -> Result<MemberIdentity, AppError> {
        let accounts = &self.consumers.accounts;
        let v = accounts.verify_apple(identity_token, raw_nonce).await?;
        let identity = self.link(user_id, AuthProvider::Apple, &v).await?;
        if !authorization_code.is_empty() && !v.audience.is_empty() {
            accounts
                .store_apple_grant(&v.subject, authorization_code, &v.audience)
                .await;
        }
        Ok(identity)
    }

    /// Links a Facebook identity (ACC-176).
    pub async fn link_facebook_identity(
        &self,
        user_id: &str,
        token: &str,
        kind: FacebookTokenKind,
        nonce: &str,
    ) -> Result<MemberIdentity, AppError> {
        let v = self
            .consumers
            .accounts
            .verify_facebook(token, kind, nonce)
            .await?;
        self.link(user_id, AuthProvider::Facebook, &v).await
    }

    /// Links a Google identity (ACC-21).
    pub async fn link_google_identity(
        &self,
        user_id: &str,
        id_token: &str,
    ) -> Result<MemberIdentity, AppError> {
        let v = self.consumers.accounts.verify_google(id_token).await?;
        self.link(user_id, AuthProvider::Google, &v).await
    }

    async fn link(
        &self,
        user_id: &str,
        provider: AuthProvider,
        v: &VerifiedIdentity,
    ) -> Result<MemberIdentity, AppError> {
        let accounts = &self.consumers.accounts;
        let q = BanListQuery {
            subject: provider_subject(provider.as_str(), &v.subject),
            email: v.email.as_deref().map(canonical_email).unwrap_or_default(),
            ..Default::default()
        };
        if accounts.is_banned(&q).await? {
            return Err(account_banned());
        }
        let existing = accounts
            .identity_by_subject(self.db.conn(), provider.as_str(), &v.subject)
            .await?;
        if let Some(e) = &existing
            && e.user_id != user_id
        {
            return Err(crate::domain::identity_in_use());
        }
        if existing.is_none() {
            let now = self.clock.now();
            accounts
                .create_identity(
                    self.db.conn(),
                    UserIdentity {
                        id: ids::new_string(),
                        user_id: user_id.to_owned(),
                        provider: provider.as_str().to_owned(),
                        provider_user_id: v.subject.clone(),
                        email: v.email.clone(),
                        email_verified: v.email_verified,
                        refresh_token_enc: None,
                        client_id: None,
                        created_at: now,
                        updated_at: now,
                    },
                )
                .await?;
        }
        self.my_identities(user_id)
            .await?
            .into_iter()
            .find(|r| r.provider == provider.as_str())
            .ok_or_else(not_found)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: link answers the identity as is when already the member's, IDENTITY_IN_USE for another member's subject, ACCOUNT_BANNED on a ban-list match, and stores the Apple grant only with a code and an audience"]
    fn link_identity_rules() {}
}
