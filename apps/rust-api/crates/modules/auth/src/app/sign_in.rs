//! The sign-in flow the verify and provider use cases share (Go `biz/sign_in.go`): the ban list
//! (ACC-70), finding, linking (ACC-15) or creating (ACC-10) the member, the session and the consent
//! standing. RB-3.5 signs provider identities through [`UseCases::sign_in`] too.

use chrono::{DateTime, SecondsFormat, TimeDelta, Utc};
use rb_infra_observability::analytics::Props;
use rb_kernel_core::enums::{AuthProvider, ConsentDocument, MemberStatus};
use rb_kernel_core::{AppError, codes, ids};
use rb_kernel_db::ConstraintKind;
use rb_mod_auth_port::{AppealOffer, AuthPayload, BanListQuery, ClientMeta, DeviceInput, SignedUp};
use rb_mod_users_port::{AuthMember, CreateAuthMemberError};

use super::{LegalVersions, UseCases};
use crate::domain::{
    Consent, DELETION_GRACE_DAYS, Identity, RESTORE_TOKEN_TTL, account_banned,
    account_pending_deletion, assert_sign_in_allowed, canonical_email, identity_in_use,
    invalid_id_token, new_opaque_token, non_empty, phone_user_email, restore_key, to_auth_user,
};

/// The consent, device and client of a sign-in (Go `SignInContext`).
#[derive(Debug, Clone)]
pub struct SignInContext {
    pub consent: Option<LegalVersions>,
    pub device: DeviceInput,
    pub meta: ClientMeta,
}

/// A verified identity to sign in (Go `verifiedSignIn`).
#[derive(Debug, Clone)]
pub(crate) struct VerifiedSignIn {
    pub provider: AuthProvider,
    pub subject: String,
    pub email: Option<String>,
    pub email_verified: bool,
    pub name: Option<String>,
}

impl VerifiedSignIn {
    /// A checked provider token to sign in (Go `fromVerified`).
    pub(crate) fn from_identity(
        provider: AuthProvider,
        v: rb_mod_auth_port::VerifiedIdentity,
    ) -> Self {
        Self {
            provider,
            subject: v.subject,
            email: v.email,
            email_verified: v.email_verified,
            name: v.name,
        }
    }
}

/// A failure of resolving the member: a lost race of two first sign-ins is retried once.
enum Resolve {
    Conflict,
    Failed(AppError),
}

impl From<AppError> for Resolve {
    fn from(e: AppError) -> Self {
        Self::Failed(e)
    }
}

impl From<rb_kernel_db::DbError> for Resolve {
    fn from(e: rb_kernel_db::DbError) -> Self {
        if e.constraint_kind() == Some(ConstraintKind::Unique) {
            Self::Conflict
        } else {
            Self::Failed(e.into())
        }
    }
}

impl From<CreateAuthMemberError> for Resolve {
    fn from(e: CreateAuthMemberError) -> Self {
        match e {
            CreateAuthMemberError::Conflict => Self::Conflict,
            CreateAuthMemberError::Other(e) => Self::Failed(e),
        }
    }
}

/// `google:<sub>` / `apple:<sub>` / `facebook:<id>` (Go `providerSubject`, ACC-70).
fn provider_subject(p: AuthProvider, subject: &str) -> String {
    format!("{}:{subject}", p.as_str().to_lowercase())
}

/// A time as Go writes it in JSON (RFC 3339, UTC).
fn wire_time(t: DateTime<Utc>) -> String {
    t.to_rfc3339_opts(SecondsFormat::AutoSi, true)
}

impl UseCases {
    /// Signs a verified identity in (Go `signer.signIn`): refused when on the ban list, otherwise
    /// the member found, linked or created, and a new session.
    pub(crate) async fn sign_in(
        &self,
        v: &VerifiedSignIn,
        sc: &SignInContext,
    ) -> Result<AuthPayload, AppError> {
        let mut q = BanListQuery::default();
        if let Some(email) = &v.email {
            q.email = canonical_email(email);
        }
        match v.provider {
            AuthProvider::Phone => q.phone = v.subject.clone(),
            AuthProvider::Email => {}
            p => q.subject = provider_subject(p, &v.subject),
        }
        if self.ban_list.is_banned(&q).await? {
            let offer = self.appeals.for_ban_list(&q).await;
            return Err(with_appeal(account_banned(), offer));
        }

        // Two first sign-ins raced: the loser finds the winner's rows on the second pass.
        let (member, is_new) = match self.resolve_member(v, sc).await {
            Ok(r) => r,
            Err(Resolve::Failed(e)) => return Err(e),
            Err(Resolve::Conflict) => match self.resolve_member(v, sc).await {
                Ok(r) => r,
                Err(Resolve::Failed(e)) => return Err(e),
                Err(Resolve::Conflict) => return Err(identity_in_use()),
            },
        };

        let mut tx = self.db.begin().await?;
        let issued = self
            .create_session(&mut tx, &member.id, &sc.device, &sc.meta)
            .await?;
        tx.commit().await?;
        let method = v.provider.as_str().to_lowercase();
        if is_new {
            let mut props = Props::new();
            props.insert("method".into(), method.clone().into());
            self.analytics.capture(&member.id, "signed_up", props);
        }
        let needs_consent = if is_new {
            false
        } else {
            !self.consents.has(&member.id).await?
        };
        tracing::info!(user_id = %member.id, provider = %v.provider.as_str(), new = is_new, "member_sign_in");
        Ok(AuthPayload {
            access_token: issued.access.value,
            refresh_token: issued.refresh_token,
            access_token_expires_at: issued.access.expires_at,
            user: to_auth_user(&member),
            is_new_user: is_new,
            needs_consent,
        })
    }

    /// Finds the member of the identity, links by verified email (ACC-15) or creates one (ACC-10).
    /// A Facebook email never links (ACC-174): an unknown Facebook identity whose email belongs to
    /// a member is `IDENTITY_IN_USE`.
    async fn resolve_member(
        &self,
        v: &VerifiedSignIn,
        sc: &SignInContext,
    ) -> Result<(AuthMember, bool), Resolve> {
        let conn = self.db.conn();
        let identity = self
            .repo
            .find_identity(conn, v.provider.as_str(), &v.subject)
            .await?;
        let mut member = match &identity {
            Some(i) => self.members.find(self.db.conn(), &i.user_id).await?,
            None => None,
        };
        let facebook = v.provider == AuthProvider::Facebook;
        if member.is_none()
            && facebook
            && let Some(email) = &v.email
            && self.member_by_verified_email(email).await?.is_some()
        {
            return Err(identity_in_use().into());
        }
        if member.is_none()
            && v.email_verified
            && !facebook
            && let Some(email) = &v.email
        {
            member = self.member_by_verified_email(email).await?;
        }
        let now = self.clock.now();
        let Some(mut member) = member else {
            return self.create_member(v, sc, now).await;
        };
        if member.status == MemberStatus::Deleted.as_str() {
            return Err(self.refuse_deleted(&member, now).await.into());
        }
        if let Err(e) = assert_sign_in_allowed(&member, now) {
            if e.code() == codes::ACCOUNT_BANNED || e.code() == codes::ACCOUNT_SUSPENDED {
                let offer = self.appeals.for_user(&member.id).await;
                return Err(with_appeal(e, offer).into());
            }
            return Err(e.into());
        }
        if identity.is_none() {
            self.repo
                .create_identity(self.db.conn(), &new_identity(&member.id, v, now))
                .await?;
        }
        if member.name.is_none()
            && let Some(name) = &v.name
        {
            self.members
                .set_name(self.db.conn(), &member.id, name)
                .await?;
            member.name = Some(name.clone());
        }
        Ok((member, false))
    }

    async fn member_by_verified_email(&self, email: &str) -> Result<Option<AuthMember>, AppError> {
        let Some(identity) = self
            .repo
            .find_identity_by_verified_email(self.db.conn(), email)
            .await?
        else {
            return Ok(None);
        };
        self.members.find(self.db.conn(), &identity.user_id).await
    }

    /// Inserts the member, its identity and the consent rows in one transaction and publishes
    /// `auth.signedUp` in its own savepoint: a lost event never fails the sign-in (ENG-589).
    async fn create_member(
        &self,
        v: &VerifiedSignIn,
        sc: &SignInContext,
        now: DateTime<Utc>,
    ) -> Result<(AuthMember, bool), Resolve> {
        // ACC-25: no member row without the current consent.
        self.consents.assert_current(sc.consent.as_ref()).await?;
        let Some(versions) = sc.consent.as_ref() else {
            return Err(invalid_id_token().into());
        };
        let is_phone = v.provider == AuthProvider::Phone;
        if v.email.is_none() && !is_phone {
            return Err(invalid_id_token().into());
        }
        let id = ids::new_string();
        // ACC-152: a phone-only member has no email; users.email is required and unique.
        let email = v.email.clone().unwrap_or_else(|| phone_user_email(&id));
        let m = AuthMember {
            id: id.clone(),
            email,
            phone: is_phone.then(|| v.subject.clone()),
            name: v.name.clone(),
            status: MemberStatus::Onboarding.as_str().to_owned(),
            suspended_until: None,
            deleted_at: None,
            purge_after: None,
            purged_at: None,
            onboarding_completed_at: None,
            created_at: now,
            updated_at: now,
        };
        let consent = |document: ConsentDocument, version: &str| Consent {
            id: ids::new_string(),
            user_id: id.clone(),
            document: document.as_str().to_owned(),
            version: version.to_owned(),
            accepted_at: now,
            ip: non_empty(&sc.meta.ip),
            user_agent: non_empty(&sc.meta.user_agent),
            platform: non_empty(&sc.device.platform),
            app_version: sc.device.app_version.as_deref().and_then(non_empty),
            created_at: now,
        };
        let rows = [
            consent(ConsentDocument::Terms, &versions.terms),
            consent(ConsentDocument::Privacy, &versions.privacy),
        ];

        let mut tx = self.db.begin().await?;
        self.members.create(tx.conn(), &m).await?;
        self.repo
            .create_identity(tx.conn(), &new_identity(&id, v, now))
            .await?;
        self.repo.create_consents(tx.conn(), &rows).await?;
        let event = SignedUp {
            user_id: id.clone(),
            method: v.provider.as_str().to_lowercase(),
        };
        if let Err(e) = self.publish_in_savepoint(&mut tx, &event).await {
            tracing::error!(user_id = %id, error = %e, "auth: auth.signedUp not stored");
        }
        tx.commit().await?;
        Ok((m, true))
    }

    async fn publish_in_savepoint(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        event: &SignedUp,
    ) -> Result<(), AppError> {
        let mut sp = tx.nested().await?;
        self.publish_signed_up(&mut sp, event).await?;
        sp.commit().await?;
        Ok(())
    }

    /// `ACCOUNT_PENDING_DELETION` with a restore token for `restoreAccount` (Go `refuseDeleted`,
    /// ACC-62).
    async fn refuse_deleted(&self, m: &AuthMember, now: DateTime<Utc>) -> AppError {
        let grace = TimeDelta::days(DELETION_GRACE_DAYS);
        let purge_at = m
            .purge_after
            .or_else(|| m.deleted_at.map(|d| d + grace))
            .unwrap_or(now + grace);
        let mut token = None;
        if m.purged_at.is_none() && purge_at > now {
            let t = new_opaque_token();
            match self
                .cache
                .set(&restore_key(&t), m.id.as_bytes(), RESTORE_TOKEN_TTL)
                .await
            {
                Ok(()) => token = Some(t),
                // The client cannot offer restore this time; signing in again retries.
                Err(e) => tracing::warn!(error = %e, "auth: restore token not issued"),
            }
        }
        account_pending_deletion()
            .with_extra("purgeAt", wire_time(purge_at))
            .with_extra("restoreToken", token)
    }
}

/// Adds the appeal offer to a refusal (Go `withAppeal`, MOD-81); a failed lookup leaves the bare
/// refusal.
fn with_appeal(refusal: AppError, offer: Result<AppealOffer, AppError>) -> AppError {
    match offer {
        Ok(o) => refusal
            .with_extra("appealStatus", o.appeal_status)
            .with_extra("reasonCategory", o.reason_category)
            .with_extra("appealToken", o.appeal_token),
        Err(e) => {
            tracing::warn!(error = %e, "appeal_offer_failed");
            refusal
        }
    }
}

fn new_identity(user_id: &str, v: &VerifiedSignIn, now: DateTime<Utc>) -> Identity {
    Identity {
        id: ids::new_string(),
        user_id: user_id.to_owned(),
        provider: v.provider.as_str().to_owned(),
        provider_user_id: v.subject.clone(),
        email: v.email.clone(),
        email_verified: v.email_verified,
        refresh_token_enc: None,
        client_id: None,
        created_at: now,
        updated_at: now,
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: integration: sign_in refuses a ban-listed email/phone/subject with ACCOUNT_BANNED and the appeal fields"]
    fn ban_list() {}

    #[test]
    #[ignore = "test ticket: integration: first verify creates an ONBOARDING member, identity, TERMS+PRIVACY consents and auth.signedUp; isNewUser true"]
    fn sign_up() {}

    #[test]
    #[ignore = "test ticket: integration: a verified email links to the member of a verified identity (ACC-15); Facebook never links (ACC-174)"]
    fn link_by_email() {}

    #[test]
    #[ignore = "test ticket: integration: a deleted member gets ACCOUNT_PENDING_DELETION with purgeAt and a restore token"]
    fn refuse_deleted() {}

    #[test]
    #[ignore = "test ticket: integration: a lost race of two first sign-ins retries once, then IDENTITY_IN_USE"]
    fn conflict_retry() {}
}
