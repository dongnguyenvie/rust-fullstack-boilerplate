//! The `UseCases` harness of the unit tests (RB-3.17): in-memory fakes for the repository and the
//! consumer traits, a fixed clock and a lazy pool that is never queried (fakes ignore `Conn`).
//! A test that needs a transaction runs against Postgres in `crates/app/tests` instead.
#![allow(dead_code)]

use std::sync::{Arc, Mutex};
use std::time::Duration;

use async_trait::async_trait;
use chrono::{DateTime, TimeZone, Utc};
use rb_infra_cache::Cache;
use rb_infra_cache::memory::MemoryCache;
use rb_infra_mailer::{Renderer, TemplatedMailer};
use rb_infra_observability::NoopAnalytics;
use rb_infra_ratelimit::FixedWindow;
use rb_infra_security::{Claims, Token, TokenError, TokenProvider};
use rb_infra_sms::{Sender, SmsError};
use rb_kernel_core::{AppError, Clock};
use rb_kernel_db::{Conn, Db, DbError, DbOptions};
use rb_kernel_http::Guards;
use rb_kernel_testkit::CaptureMailer;
use rb_mod_auth_port::{AppealOffer, BanListQuery, VerifiedIdentity};
use rb_mod_users_port::{AuthMember, CreateAuthMemberError};

use super::*;
use crate::domain::{Consent, Identity, Session};

/// A clock that only moves when the test says so.
pub struct FixedClock(pub Mutex<DateTime<Utc>>);

impl FixedClock {
    pub fn at_noon() -> Arc<Self> {
        Arc::new(Self(Mutex::new(
            Utc.with_ymd_and_hms(2026, 11, 8, 12, 0, 0).unwrap(),
        )))
    }
    pub fn advance(&self, by: Duration) {
        let mut t = self.0.lock().unwrap();
        *t += chrono::Duration::from_std(by).unwrap();
    }
}

impl Clock for FixedClock {
    fn now(&self) -> DateTime<Utc> {
        *self.0.lock().unwrap()
    }
}

/// `sessions` and `consents` in memory; every other method is a test bug when reached.
#[derive(Default)]
pub struct FakeRepo {
    pub sessions: Mutex<Vec<Session>>,
    pub consents: Mutex<Vec<Consent>>,
    pub consent_reads: Mutex<usize>,
}

#[async_trait]
impl Repository for FakeRepo {
    async fn create_session(
        &self,
        _: Conn<'_>,
        row: &Session,
        _: usize,
    ) -> Result<Vec<String>, DbError> {
        self.sessions.lock().unwrap().push(row.clone());
        Ok(vec![])
    }
    async fn find_session(&self, _: Conn<'_>, id: &str) -> Result<Option<Session>, DbError> {
        Ok(self
            .sessions
            .lock()
            .unwrap()
            .iter()
            .find(|s| s.id == id)
            .cloned())
    }
    async fn find_session_by_refresh_hash(
        &self,
        _: Conn<'_>,
        _: &str,
    ) -> Result<Option<Session>, DbError> {
        unimplemented!("find_session_by_refresh_hash")
    }
    async fn find_live_session(
        &self,
        _: Conn<'_>,
        id: &str,
        now: DateTime<Utc>,
    ) -> Result<Option<Session>, DbError> {
        Ok(self
            .sessions
            .lock()
            .unwrap()
            .iter()
            .find(|s| s.id == id && s.revoked_at.is_none() && s.expires_at > now)
            .cloned())
    }
    async fn rotate_session(&self, _: Conn<'_>, _: &Session, _: &str) -> Result<bool, DbError> {
        unimplemented!("rotate_session")
    }
    async fn revoke_session(&self, _: Conn<'_>, _: &str, _: DateTime<Utc>) -> Result<(), DbError> {
        unimplemented!("revoke_session")
    }
    async fn revoke_own_session(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<bool, DbError> {
        unimplemented!("revoke_own_session")
    }
    async fn revoke_all_sessions(
        &self,
        _: Conn<'_>,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<Vec<String>, DbError> {
        unimplemented!("revoke_all_sessions")
    }
    async fn list_active_sessions(
        &self,
        _: Conn<'_>,
        user_id: &str,
        now: DateTime<Utc>,
    ) -> Result<Vec<Session>, DbError> {
        let mut v: Vec<Session> = self
            .sessions
            .lock()
            .unwrap()
            .iter()
            .filter(|s| s.user_id == user_id && s.revoked_at.is_none() && s.expires_at > now)
            .cloned()
            .collect();
        v.sort_by_key(|s| std::cmp::Reverse(s.last_used_at));
        Ok(v)
    }
    async fn has_consent(
        &self,
        _: Conn<'_>,
        user_id: &str,
        document: &str,
        version: &str,
    ) -> Result<bool, DbError> {
        *self.consent_reads.lock().unwrap() += 1;
        Ok(self
            .consents
            .lock()
            .unwrap()
            .iter()
            .any(|c| c.user_id == user_id && c.document == document && c.version == version))
    }
    async fn create_consents(&self, _: Conn<'_>, rows: &[Consent]) -> Result<(), DbError> {
        self.consents.lock().unwrap().extend_from_slice(rows);
        Ok(())
    }
    async fn shares_device(&self, _: Conn<'_>, _: &str, _: &str) -> Result<bool, DbError> {
        unimplemented!()
    }
    async fn user_ids_by_subject(&self, _: Conn<'_>, _: &str) -> Result<Vec<String>, DbError> {
        unimplemented!()
    }
    async fn find_identity(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
    ) -> Result<Option<Identity>, DbError> {
        unimplemented!()
    }
    async fn find_identity_by_verified_email(
        &self,
        _: Conn<'_>,
        _: &str,
    ) -> Result<Option<Identity>, DbError> {
        unimplemented!()
    }
    async fn create_identity(&self, _: Conn<'_>, _: &Identity) -> Result<(), DbError> {
        unimplemented!()
    }
    async fn list_identities(&self, _: Conn<'_>, _: &str) -> Result<Vec<Identity>, DbError> {
        unimplemented!()
    }
    async fn lock_identities(&self, _: Conn<'_>, _: &str) -> Result<(), DbError> {
        unimplemented!()
    }
    async fn delete_identity(&self, _: Conn<'_>, _: &str) -> Result<(), DbError> {
        unimplemented!()
    }
    async fn set_email_identity(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<String, DbError> {
        unimplemented!()
    }
    async fn set_phone_identity(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<String, DbError> {
        unimplemented!()
    }
    async fn email_taken(&self, _: Conn<'_>, _: &str, _: &str) -> Result<bool, DbError> {
        unimplemented!()
    }
    async fn phone_taken(&self, _: Conn<'_>, _: &str, _: &str) -> Result<bool, DbError> {
        unimplemented!()
    }
    async fn apple_grant_of(
        &self,
        _: Conn<'_>,
        _: &str,
    ) -> Result<Option<(String, String)>, DbError> {
        unimplemented!()
    }
    async fn purge_member(&self, _: Conn<'_>, _: &str) -> Result<(), DbError> {
        unimplemented!()
    }
}

/// The current legal versions, changeable by the test.
pub struct FakeLegal(pub Mutex<LegalVersions>);

#[async_trait]
impl Legal for FakeLegal {
    async fn consent_versions(&self) -> Result<LegalVersions, AppError> {
        Ok(self.0.lock().unwrap().clone())
    }
}

struct NoMembers;
#[async_trait]
impl Members for NoMembers {
    async fn find(&self, _: Conn<'_>, _: &str) -> Result<Option<AuthMember>, AppError> {
        Ok(None)
    }
    async fn create(&self, _: Conn<'_>, _: &AuthMember) -> Result<(), CreateAuthMemberError> {
        unimplemented!()
    }
    async fn set_name(&self, _: Conn<'_>, _: &str, _: &str) -> Result<(), AppError> {
        unimplemented!()
    }
    async fn touch_last_active(&self, _: Conn<'_>, _: &str, _: Duration) -> Result<(), AppError> {
        unimplemented!()
    }
}

struct NoEvents;
impl rb_infra_events::Publisher for NoEvents {
    fn publish<'a, 'c>(
        &'a self,
        _: &'a mut rb_kernel_db::Tx<'c>,
        _: &'a str,
        _: serde_json::Value,
    ) -> rb_infra_queue::BoxFuture<'a, Result<(), rb_infra_events::EventsError>> {
        Box::pin(std::future::ready(Ok(())))
    }
}

struct NoBans;
#[async_trait]
impl BanListChecker for NoBans {
    async fn is_banned(&self, _: &BanListQuery) -> Result<bool, AppError> {
        Ok(false)
    }
}

struct NoAppeals;
#[async_trait]
impl SanctionAppeals for NoAppeals {
    async fn for_user(&self, _: &str) -> Result<AppealOffer, AppError> {
        unimplemented!()
    }
    async fn for_ban_list(&self, _: &BanListQuery) -> Result<AppealOffer, AppError> {
        unimplemented!()
    }
}

struct NoTokens;
impl TokenProvider for NoTokens {
    fn issue(&self, _: Claims, _: chrono::Duration) -> Result<Token, TokenError> {
        unimplemented!()
    }
    fn parse(&self, _: &str, _: &str) -> Result<Claims, TokenError> {
        unimplemented!()
    }
}

/// Texts kept in order; `fail` makes the next sends fail.
#[derive(Default)]
pub struct CaptureSms {
    pub sent: Mutex<Vec<(String, String)>>,
    pub fail: std::sync::atomic::AtomicBool,
}

impl Sender for CaptureSms {
    fn send<'a>(
        &'a self,
        to: &'a str,
        body: &'a str,
    ) -> rb_infra_sms::BoxFuture<'a, Result<(), SmsError>> {
        let failed = self.fail.load(std::sync::atomic::Ordering::SeqCst);
        if !failed {
            self.sent.lock().unwrap().push((to.into(), body.into()));
        }
        Box::pin(std::future::ready(if failed {
            Err(SmsError::Send("fake sms down".into()))
        } else {
            Ok(())
        }))
    }
}

/// A template folder with `otp-code` (dim locale) written once per process.
fn template_dir() -> std::path::PathBuf {
    let dir = std::env::temp_dir().join(format!("rb-auth-templates-{}", std::process::id()));
    let _ = std::fs::create_dir_all(dir.join("otp"));
    std::fs::write(
        dir.join("manifest.json"),
        r#"{"otp-code":{"dir":"otp","dims":["locale"],"keys":["code","expiresInMinutes","locale"]}}"#,
    )
    .unwrap();
    for loc in ["en", "vi"] {
        let body = "code={{.code}} minutes={{.expiresInMinutes}} locale={{.locale}}";
        std::fs::write(dir.join(format!("otp/{loc}.html")), body).unwrap();
        std::fs::write(dir.join(format!("otp/{loc}.txt")), body).unwrap();
        std::fs::write(dir.join(format!("otp/{loc}_subject.txt")), format!("subject {loc}")).unwrap();
    }
    dir
}

/// A verifier that answers the identity the test set, or fails.
#[derive(Default)]
pub struct FakeVerifier(pub Mutex<Option<VerifiedIdentity>>);

impl FakeVerifier {
    fn answer(&self) -> Result<VerifiedIdentity, IdpError> {
        self.0
            .lock()
            .unwrap()
            .clone()
            .ok_or_else(|| "verifier refused".into())
    }
}

#[async_trait]
impl IdentityVerifier for FakeVerifier {
    async fn google(&self, _: &str, _: &[String]) -> Result<VerifiedIdentity, IdpError> {
        self.answer()
    }
    async fn apple(&self, _: &str, _: &str, _: &[String]) -> Result<VerifiedIdentity, IdpError> {
        self.answer()
    }
    async fn facebook_limited(
        &self,
        _: &str,
        _: &str,
        _: &str,
    ) -> Result<VerifiedIdentity, IdpError> {
        self.answer()
    }
    async fn facebook_access_token(
        &self,
        _: &str,
        _: &str,
        _: &str,
    ) -> Result<VerifiedIdentity, IdpError> {
        self.answer()
    }
}

struct NoGrants;
#[async_trait]
impl AppleGrants for NoGrants {
    async fn exchange(&self, _: &str, _: &str) -> String {
        String::new()
    }
    async fn revoke(&self, _: &str, _: &str) -> Result<(), IdpError> {
        Ok(())
    }
}

struct NoGrantStore;
#[async_trait]
impl AppleGrantStore for NoGrantStore {
    async fn set_apple_grant(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<(), DbError> {
        Ok(())
    }
}

/// The use cases and the fakes a test reads back.
pub struct Harness {
    pub cases: UseCases,
    pub repo: Arc<FakeRepo>,
    pub clock: Arc<FixedClock>,
    pub cache: Arc<MemoryCache>,
    pub legal: Arc<FakeLegal>,
    pub verifier: Arc<FakeVerifier>,
    pub mail: Arc<CaptureMailer>,
    pub sms: Arc<CaptureSms>,
}

impl Harness {
    pub fn new() -> Self {
        Self::with(IdpSettings::default(), vec![])
    }

    pub fn with(idp: IdpSettings, allowed_countries: Vec<String>) -> Self {
        let repo = Arc::new(FakeRepo::default());
        let clock = FixedClock::at_noon();
        let cache = Arc::new(MemoryCache::new(1000));
        let legal = Arc::new(FakeLegal(Mutex::new(LegalVersions {
            terms: "t1".into(),
            privacy: "p1".into(),
        })));
        let verifier = Arc::new(FakeVerifier::default());
        let mail = Arc::new(CaptureMailer::new());
        let sms = Arc::new(CaptureSms::default());
        let db = Db::connect_lazy(&DbOptions::new("postgres://u:p@127.0.0.1:1/none")).unwrap();
        let cache_dyn: Arc<dyn Cache> = cache.clone();
        let cases = UseCases::new(Components {
            repo: repo.clone(),
            db: db.clone(),
            clock: clock.clone(),
            cache: cache_dyn.clone(),
            events: Arc::new(NoEvents),
            limiter: Arc::new(FixedWindow::new(cache_dyn.clone(), "rl")),
            tokens: Arc::new(NoTokens),
            guards: Arc::new(Guards::new()),
            mail: Arc::new(TemplatedMailer::new(
                Renderer::new(template_dir()),
                mail.clone(),
            )),
            sms: sms.clone(),
            analytics: Arc::new(NoopAnalytics),
            settings: Settings {
                access_ttl: Duration::from_secs(900),
                refresh_ttl: Duration::from_secs(86400),
                max_sessions: 5,
                otp_secret: "secret".into(),
                allowed_countries,
            },
            consents: Arc::new(ConsentProvider::new(
                repo.clone(),
                db,
                cache_dyn,
                legal.clone(),
            )),
            consumers: Consumers {
                members: Arc::new(NoMembers),
                legal: legal.clone(),
                ban_list: Arc::new(NoBans),
                appeals: Arc::new(NoAppeals),
            },
            idp: Idp {
                settings: idp,
                verifier: verifier.clone(),
                grants: Arc::new(NoGrants),
            },
            grant_store: Arc::new(NoGrantStore),
        });
        Self {
            cases,
            repo,
            clock,
            cache,
            legal,
            verifier,
            mail,
            sms,
        }
    }
}
