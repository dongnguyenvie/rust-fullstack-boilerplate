//! The `UseCases` harness of the unit tests (RB-3.21), same pattern as the auth harness: in-memory
//! fakes for the repository and the consumer traits, a fixed clock and a lazy pool that is never
//! queried (fakes ignore `Conn`). A test that needs a transaction runs against Postgres instead.
#![allow(dead_code, clippy::unwrap_used, clippy::expect_used)]

use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use async_trait::async_trait;
use chrono::{DateTime, TimeZone, Utc};
use rb_infra_cache::Cache;
use rb_infra_cache::memory::MemoryCache;
use rb_infra_mailer::{Renderer, TemplatedMailer};
use rb_infra_observability::NoopAnalytics;
use rb_infra_queue::{BoxFuture, EnqueueOptions, Queue, QueueError};
use rb_infra_ratelimit::FixedWindow;
use rb_kernel_core::AppError;
pub use rb_kernel_core::Clock;
use rb_kernel_core::enums::{FacebookTokenKind, Locale};
use rb_kernel_db::{Conn, Db, DbError, DbOptions};
use rb_kernel_http::Guards;
use rb_kernel_testkit::{CaptureMailer, MemoryStore};
use rb_mod_auth_port::{
    AuthPayload, BanListQuery, ClientMeta, DeviceInput, OtpChallenge, ParsedPhone, UserIdentity,
    UserSession, VerifiedIdentity,
};
use rb_mod_users_port::AuthMember;
use rb_mod_users_port::notifications::{MailAudienceMember, MailAudienceQuery, MailMember};
use serde_json::Value;

use super::exports::{ExportConsent, ExportIdentity, ExportRecord, PhotosExport, SafetyExport};
use super::*;
use crate::domain::User;

/// A clock that only moves when the test says so.
pub struct FixedClock(pub Mutex<DateTime<Utc>>);

impl FixedClock {
    pub fn at_noon() -> Arc<Self> {
        Arc::new(Self(Mutex::new(
            Utc.with_ymd_and_hms(2026, 11, 8, 12, 0, 0).unwrap(),
        )))
    }
    pub fn advance(&self, by: Duration) {
        *self.0.lock().unwrap() += chrono::Duration::from_std(by).unwrap();
    }
}

impl Clock for FixedClock {
    fn now(&self) -> DateTime<Utc> {
        *self.0.lock().unwrap()
    }
}

/// An ACTIVE, named, onboarded member; tests change the fields they care about.
pub fn user(id: &str) -> User {
    let at = Utc.with_ymd_and_hms(2026, 11, 1, 9, 0, 0).unwrap();
    User {
        id: id.to_owned(),
        email: format!("{id}@example.test"),
        phone: None,
        name: None,
        status: "ACTIVE".into(),
        suspended_until: None,
        first_name: Some("Lan".into()),
        last_active_at: None,
        time_zone: "UTC".into(),
        locale: "en".into(),
        onboarding_completed_at: Some(at),
        deleted_at: None,
        purge_after: None,
        purged_at: None,
        deletion_reason: None,
        status_before_deletion: None,
        created_at: at,
        updated_at: at,
    }
}

/// `users` in memory; the methods no unit test reaches are a test bug when called.
#[derive(Default)]
pub struct FakeRepo {
    pub users: Mutex<Vec<User>>,
    pub overdue: Mutex<Vec<(String, DateTime<Utc>)>>,
    pub overdue_asked: Mutex<Vec<(DateTime<Utc>, i64)>>,
    pub directory_queries: Mutex<Vec<DirectoryQuery>>,
    /// The ids `email_taken` answers true for.
    pub taken_emails: Mutex<HashSet<String>>,
}

impl FakeRepo {
    pub fn put(&self, u: User) {
        self.users.lock().unwrap().push(u);
    }
    pub fn get(&self, id: &str) -> User {
        self.users
            .lock()
            .unwrap()
            .iter()
            .find(|u| u.id == id)
            .cloned()
            .unwrap()
    }
}

#[async_trait]
impl Repository for FakeRepo {
    async fn find_user(&self, _: Conn<'_>, id: &str) -> Result<Option<User>, DbError> {
        Ok(self
            .users
            .lock()
            .unwrap()
            .iter()
            .find(|u| u.id == id)
            .cloned())
    }
    async fn find_users(&self, _: Conn<'_>, _: &[String]) -> Result<Vec<User>, DbError> {
        unimplemented!("find_users")
    }
    async fn mail_members(&self, _: Conn<'_>, _: &[String]) -> Result<Vec<MailMember>, DbError> {
        unimplemented!("mail_members")
    }
    async fn mail_member_id_by_email(
        &self,
        _: Conn<'_>,
        _: &str,
    ) -> Result<Option<String>, DbError> {
        unimplemented!("mail_member_id_by_email")
    }
    async fn mail_audience(
        &self,
        _: Conn<'_>,
        _: &MailAudienceQuery,
        _: &str,
        _: i64,
    ) -> Result<Vec<MailAudienceMember>, DbError> {
        unimplemented!("mail_audience")
    }
    async fn set_first_name(
        &self,
        _: Conn<'_>,
        id: &str,
        first_name: &str,
        now: DateTime<Utc>,
    ) -> Result<(), DbError> {
        for u in self.users.lock().unwrap().iter_mut().filter(|u| u.id == id) {
            u.first_name = Some(first_name.to_owned());
            u.updated_at = now;
        }
        Ok(())
    }
    async fn email_taken(&self, _: Conn<'_>, user_id: &str, email: &str) -> Result<bool, DbError> {
        let _ = user_id;
        Ok(self.taken_emails.lock().unwrap().contains(email))
    }
    async fn set_email(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<(), DbError> {
        unimplemented!("set_email")
    }
    async fn set_phone(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<(), DbError> {
        unimplemented!("set_phone")
    }
    async fn set_contact_after_unlink(
        &self,
        _: Conn<'_>,
        _: &str,
        _: Option<&str>,
        _: bool,
        _: DateTime<Utc>,
    ) -> Result<(), DbError> {
        unimplemented!("set_contact_after_unlink")
    }
    async fn set_locale(
        &self,
        _: Conn<'_>,
        id: &str,
        locale: &str,
        now: DateTime<Utc>,
    ) -> Result<(), DbError> {
        for u in self.users.lock().unwrap().iter_mut().filter(|u| u.id == id) {
            u.locale = locale.to_owned();
            u.updated_at = now;
        }
        Ok(())
    }
    async fn complete_onboarding(
        &self,
        _: Conn<'_>,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<bool, DbError> {
        unimplemented!("complete_onboarding")
    }
    async fn list_directory(&self, _: Conn<'_>, q: &DirectoryQuery) -> Result<Vec<User>, DbError> {
        self.directory_queries.lock().unwrap().push(q.clone());
        let mut v: Vec<User> = self
            .users
            .lock()
            .unwrap()
            .iter()
            .filter(|u| u.status == "ACTIVE" && u.id != q.viewer_id && !q.exclude.contains(&u.id))
            .filter(|u| match &q.after {
                Some((at, id)) => (u.created_at, &u.id) < (*at, id),
                None => true,
            })
            .cloned()
            .collect();
        v.sort_by(|a, b| (b.created_at, &b.id).cmp(&(a.created_at, &a.id)));
        v.truncate(usize::try_from(q.limit).unwrap());
        Ok(v)
    }
    async fn search_users(&self, _: Conn<'_>, _: &AdminUserQuery) -> Result<Vec<User>, DbError> {
        unimplemented!("search_users")
    }
    async fn create_auth_member(&self, _: Conn<'_>, _: &AuthMember) -> Result<(), DbError> {
        unimplemented!("create_auth_member")
    }
    async fn set_auth_member_name(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<(), DbError> {
        unimplemented!("set_auth_member_name")
    }
    async fn touch_last_active(
        &self,
        _: Conn<'_>,
        _: &str,
        _: DateTime<Utc>,
        _: Duration,
    ) -> Result<(), DbError> {
        unimplemented!("touch_last_active")
    }
    async fn mark_deleted(
        &self,
        _: Conn<'_>,
        _: &str,
        _: DateTime<Utc>,
        _: DateTime<Utc>,
        _: Option<&str>,
    ) -> Result<bool, DbError> {
        unimplemented!("mark_deleted")
    }
    async fn restore(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<bool, DbError> {
        unimplemented!("restore")
    }
    async fn overdue_purges(
        &self,
        _: Conn<'_>,
        before: DateTime<Utc>,
        limit: i64,
    ) -> Result<Vec<(String, DateTime<Utc>)>, DbError> {
        self.overdue_asked.lock().unwrap().push((before, limit));
        let mut v: Vec<_> = self
            .overdue
            .lock()
            .unwrap()
            .iter()
            .filter(|(_, at)| *at < before)
            .cloned()
            .collect();
        v.sort_by_key(|(_, at)| *at);
        v.truncate(usize::try_from(limit).unwrap());
        Ok(v)
    }
    async fn export_storage_keys(&self, _: Conn<'_>, _: &str) -> Result<Vec<String>, DbError> {
        unimplemented!("export_storage_keys")
    }
    async fn purge_user(&self, _: Conn<'_>, _: &str, _: DateTime<Utc>) -> Result<(), DbError> {
        unimplemented!("purge_user")
    }
}

/// `data_exports` in memory.
#[derive(Default)]
pub struct FakeExports {
    pub rows: Mutex<Vec<DataExport>>,
    pub expired: Mutex<Vec<String>>,
}

#[async_trait]
impl DataExportRepository for FakeExports {
    async fn latest_export(
        &self,
        _: Conn<'_>,
        user_id: &str,
    ) -> Result<Option<DataExport>, DbError> {
        Ok(self
            .rows
            .lock()
            .unwrap()
            .iter()
            .filter(|r| r.user_id == user_id)
            .max_by_key(|r| r.requested_at)
            .cloned())
    }
    async fn latest_counted_export(
        &self,
        _: Conn<'_>,
        user_id: &str,
    ) -> Result<Option<DataExport>, DbError> {
        Ok(self
            .rows
            .lock()
            .unwrap()
            .iter()
            .filter(|r| r.user_id == user_id && r.status != "FAILED")
            .max_by_key(|r| r.requested_at)
            .cloned())
    }
    async fn create_export(
        &self,
        _: Conn<'_>,
        id: &str,
        user_id: &str,
        now: DateTime<Utc>,
    ) -> Result<(), DbError> {
        self.rows.lock().unwrap().push(DataExport {
            id: id.to_owned(),
            user_id: user_id.to_owned(),
            status: "PENDING".into(),
            requested_at: now,
            ready_at: None,
            expires_at: None,
            storage_key: None,
        });
        Ok(())
    }
    async fn find_export(&self, _: Conn<'_>, id: &str) -> Result<Option<DataExport>, DbError> {
        Ok(self
            .rows
            .lock()
            .unwrap()
            .iter()
            .find(|r| r.id == id)
            .cloned())
    }
    async fn mark_export_ready(
        &self,
        _: Conn<'_>,
        _: &str,
        _: DateTime<Utc>,
        _: DateTime<Utc>,
        _: &str,
        _: &str,
        _: i32,
    ) -> Result<(), DbError> {
        unimplemented!("mark_export_ready")
    }
    async fn mark_export_failed(&self, _: Conn<'_>, _: &str) -> Result<(), DbError> {
        unimplemented!("mark_export_failed")
    }
    async fn due_exports(
        &self,
        _: Conn<'_>,
        now: DateTime<Utc>,
        limit: i64,
    ) -> Result<Vec<DataExport>, DbError> {
        Ok(self
            .rows
            .lock()
            .unwrap()
            .iter()
            .filter(|r| r.status == "READY" && r.expires_at.is_some_and(|t| t <= now))
            .take(usize::try_from(limit).unwrap())
            .cloned()
            .collect())
    }
    async fn mark_export_expired(&self, _: Conn<'_>, id: &str) -> Result<(), DbError> {
        for r in self.rows.lock().unwrap().iter_mut().filter(|r| r.id == id) {
            r.status = "EXPIRED".into();
            r.storage_key = None;
        }
        self.expired.lock().unwrap().push(id.to_owned());
        Ok(())
    }
    async fn identities_of(&self, _: Conn<'_>, _: &str) -> Result<Vec<ExportIdentity>, DbError> {
        unimplemented!("identities_of")
    }
    async fn consents_of(&self, _: Conn<'_>, _: &str) -> Result<Vec<ExportConsent>, DbError> {
        unimplemented!("consents_of")
    }
}

/// One enqueued job.
#[derive(Debug, Clone)]
pub struct Enqueued {
    pub name: String,
    pub payload: Value,
    pub delay: Option<Duration>,
    pub dedupe_id: Option<String>,
}

/// A queue that records what was enqueued.
#[derive(Default)]
pub struct RecordingQueue {
    pub jobs: Mutex<Vec<Enqueued>>,
}

impl Queue for RecordingQueue {
    fn enqueue<'a>(
        &'a self,
        name: &'a str,
        payload: Value,
        opts: EnqueueOptions,
    ) -> BoxFuture<'a, Result<String, QueueError>> {
        let id = opts.dedupe_id.clone().unwrap_or_else(|| "job".into());
        self.jobs.lock().unwrap().push(Enqueued {
            name: name.to_owned(),
            payload,
            delay: opts.delay,
            dedupe_id: opts.dedupe_id,
        });
        Box::pin(std::future::ready(Ok(id)))
    }
    fn cancel<'a>(&'a self, _: &'a str) -> BoxFuture<'a, Result<(), QueueError>> {
        Box::pin(std::future::ready(Ok(())))
    }
}

struct NoEvents;
impl rb_infra_events::Publisher for NoEvents {
    fn publish<'a, 'c>(
        &'a self,
        _: &'a mut rb_kernel_db::Tx<'c>,
        _: &'a str,
        _: Value,
    ) -> BoxFuture<'a, Result<(), rb_infra_events::EventsError>> {
        Box::pin(std::future::ready(Ok(())))
    }
}

/// The auth module as the users module sees it: ban list, identities, challenges, all in memory.
#[derive(Default)]
pub struct FakeAccounts {
    pub banned_emails: Mutex<HashSet<String>>,
    pub banned_phones: Mutex<HashSet<String>>,
    pub banned_subjects: Mutex<HashSet<String>>,
    /// Addresses and numbers held by another member's identity.
    pub taken_emails: Mutex<HashSet<String>>,
    pub taken_phones: Mutex<HashSet<String>>,
    pub identities: Mutex<Vec<UserIdentity>>,
    pub verified: Mutex<Option<VerifiedIdentity>>,
    pub otp_requests: Mutex<Vec<(String, Locale)>>,
    pub parsed: Mutex<Vec<(String, String)>>,
    pub apple_grants_stored: Mutex<Vec<(String, String, String)>>,
    pub revoked_grants: Mutex<Vec<(String, String)>>,
    pub fail_revoke: AtomicBool,
    pub resend_at: Mutex<Option<DateTime<Utc>>>,
}

#[async_trait]
impl Accounts for FakeAccounts {
    async fn revoke_all_sessions(&self, _: &str) -> Result<(), AppError> {
        unimplemented!("revoke_all_sessions")
    }
    async fn redeem_restore_token(&self, _: &str) -> Result<Option<String>, AppError> {
        unimplemented!("redeem_restore_token")
    }
    async fn start_session(
        &self,
        _: &str,
        _: &DeviceInput,
        _: &ClientMeta,
    ) -> Result<AuthPayload, AppError> {
        unimplemented!("start_session")
    }
    async fn apple_grant_of(&self, _: &str) -> Result<Option<AppleGrant>, AppError> {
        unimplemented!("apple_grant_of")
    }
    async fn revoke_apple_grant(&self, enc: &str, client_id: &str) -> Result<(), AppError> {
        self.revoked_grants
            .lock()
            .unwrap()
            .push((enc.to_owned(), client_id.to_owned()));
        if self.fail_revoke.load(Ordering::SeqCst) {
            return Err(AppError::internal("apple down"));
        }
        Ok(())
    }
    async fn purge_member(&self, _: Conn<'_>, _: &str) -> Result<(), AppError> {
        unimplemented!("purge_member")
    }
    async fn verify_google(&self, _: &str) -> Result<VerifiedIdentity, AppError> {
        Ok(self.verified.lock().unwrap().clone().unwrap())
    }
    async fn verify_apple(&self, _: &str, _: &str) -> Result<VerifiedIdentity, AppError> {
        Ok(self.verified.lock().unwrap().clone().unwrap())
    }
    async fn verify_facebook(
        &self,
        _: &str,
        _: FacebookTokenKind,
        _: &str,
    ) -> Result<VerifiedIdentity, AppError> {
        Ok(self.verified.lock().unwrap().clone().unwrap())
    }
    async fn store_apple_grant(&self, subject: &str, code: &str, client_id: &str) {
        self.apple_grants_stored.lock().unwrap().push((
            subject.to_owned(),
            code.to_owned(),
            client_id.to_owned(),
        ));
    }
    async fn request_email_otp(
        &self,
        email: &str,
        locale: Locale,
        _: &str,
    ) -> Result<OtpChallenge, AppError> {
        self.otp_requests
            .lock()
            .unwrap()
            .push((email.to_owned(), locale));
        Ok(OtpChallenge {
            challenge_id: "chal-1".into(),
            resend_available_at: self.resend_at.lock().unwrap().unwrap(),
        })
    }
    async fn verify_email_otp(&self, _: &str, _: &str) -> Result<String, AppError> {
        unimplemented!("verify_email_otp")
    }
    fn parse_phone(&self, raw: &str, country: &str) -> Result<ParsedPhone, AppError> {
        self.parsed
            .lock()
            .unwrap()
            .push((raw.to_owned(), country.to_owned()));
        Ok(ParsedPhone {
            e164: "+84912345678".into(),
            country: country.to_owned(),
            prefix: "849123".into(),
        })
    }
    async fn request_phone_otp(
        &self,
        phone: &ParsedPhone,
        locale: Locale,
        _: &str,
    ) -> Result<OtpChallenge, AppError> {
        self.otp_requests
            .lock()
            .unwrap()
            .push((phone.e164.clone(), locale));
        Ok(OtpChallenge {
            challenge_id: "chal-2".into(),
            resend_available_at: self.resend_at.lock().unwrap().unwrap(),
        })
    }
    async fn verify_phone_otp(&self, _: &str, _: &str) -> Result<String, AppError> {
        unimplemented!("verify_phone_otp")
    }
    async fn send_phone_changed_notice(&self, _: &str, _: &str, _: Locale) {
        unimplemented!("send_phone_changed_notice")
    }
    async fn is_banned(&self, q: &BanListQuery) -> Result<bool, AppError> {
        Ok(
            (!q.email.is_empty() && self.banned_emails.lock().unwrap().contains(&q.email))
                || (!q.phone.is_empty() && self.banned_phones.lock().unwrap().contains(&q.phone))
                || (!q.subject.is_empty()
                    && self.banned_subjects.lock().unwrap().contains(&q.subject)),
        )
    }
    async fn identities(&self, _: Conn<'_>, user_id: &str) -> Result<Vec<UserIdentity>, AppError> {
        let mut v: Vec<_> = self
            .identities
            .lock()
            .unwrap()
            .iter()
            .filter(|i| i.user_id == user_id)
            .cloned()
            .collect();
        v.sort_by_key(|i| i.created_at);
        Ok(v)
    }
    async fn user_ids_by_subject(&self, _: Conn<'_>, _: &str) -> Result<Vec<String>, AppError> {
        unimplemented!("user_ids_by_subject")
    }
    async fn active_sessions(&self, _: Conn<'_>, _: &str) -> Result<Vec<UserSession>, AppError> {
        unimplemented!("active_sessions")
    }
    async fn identity_by_subject(
        &self,
        _: Conn<'_>,
        provider: &str,
        subject: &str,
    ) -> Result<Option<UserIdentity>, AppError> {
        Ok(self
            .identities
            .lock()
            .unwrap()
            .iter()
            .find(|i| i.provider == provider && i.provider_user_id == subject)
            .cloned())
    }
    async fn create_identity(&self, _: Conn<'_>, identity: UserIdentity) -> Result<(), AppError> {
        self.identities.lock().unwrap().push(identity);
        Ok(())
    }
    async fn lock_identities(&self, _: Conn<'_>, _: &str) -> Result<(), AppError> {
        unimplemented!("lock_identities")
    }
    async fn delete_identity(&self, _: Conn<'_>, _: &str) -> Result<(), AppError> {
        unimplemented!("delete_identity")
    }
    async fn set_email_identity(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<String, AppError> {
        unimplemented!("set_email_identity")
    }
    async fn set_phone_identity(
        &self,
        _: Conn<'_>,
        _: &str,
        _: &str,
        _: DateTime<Utc>,
    ) -> Result<String, AppError> {
        unimplemented!("set_phone_identity")
    }
    async fn email_taken(&self, _: Conn<'_>, _: &str, email: &str) -> Result<bool, AppError> {
        Ok(self.taken_emails.lock().unwrap().contains(email))
    }
    async fn phone_taken(&self, _: Conn<'_>, _: &str, phone: &str) -> Result<bool, AppError> {
        Ok(self.taken_phones.lock().unwrap().contains(phone))
    }
}

/// The consent answer the test sets.
pub struct FakeConsent(pub AtomicBool);

#[async_trait]
impl ConsentCheck for FakeConsent {
    async fn has_current_consent(&self, _: &str) -> Result<bool, AppError> {
        Ok(self.0.load(Ordering::SeqCst))
    }
}

/// The blocked ids the test sets, for every viewer.
#[derive(Default)]
pub struct FakeBlocks(pub Mutex<Vec<String>>);

#[async_trait]
impl Blocks for FakeBlocks {
    async fn blocked_ids(&self, _: &str) -> Result<Vec<String>, AppError> {
        Ok(self.0.lock().unwrap().clone())
    }
}

/// The first photo URLs the test sets.
#[derive(Default)]
pub struct FakePhotos(pub Mutex<HashMap<String, String>>);

#[async_trait]
impl Photos for FakePhotos {
    async fn first_photo_urls(&self, ids: &[String]) -> Result<HashMap<String, String>, AppError> {
        let all = self.0.lock().unwrap();
        Ok(ids
            .iter()
            .filter_map(|i| all.get(i).map(|u| (i.clone(), u.clone())))
            .collect())
    }
}

struct NoExports;
#[async_trait]
impl Exports for NoExports {
    async fn photos(&self, _: &str) -> Result<PhotosExport, AppError> {
        unimplemented!()
    }
    async fn messages(&self, _: &str) -> Result<Vec<ExportRecord>, AppError> {
        unimplemented!()
    }
    async fn safety(&self, _: &str) -> Result<SafetyExport, AppError> {
        unimplemented!()
    }
    async fn subscriptions(&self, _: &str) -> Result<Value, AppError> {
        unimplemented!()
    }
}

struct NoAdminIndex;
#[async_trait]
impl AdminIndex for NoAdminIndex {
    async fn reported_user_of(&self, _: &str) -> Result<Option<String>, AppError> {
        Ok(None)
    }
    async fn paid_among(&self, _: &[String], _: Option<&str>) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
    async fn flagged_among(&self, _: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
    async fn open_reported_among(&self, _: &[String]) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
}

/// The use cases and the fakes a test reads back.
pub struct Harness {
    pub cases: Arc<UseCases>,
    pub repo: Arc<FakeRepo>,
    pub exports: Arc<FakeExports>,
    pub accounts: Arc<FakeAccounts>,
    pub consent: Arc<FakeConsent>,
    pub blocks: Arc<FakeBlocks>,
    pub photos: Arc<FakePhotos>,
    pub clock: Arc<FixedClock>,
    pub cache: Arc<MemoryCache>,
    pub queue: Arc<RecordingQueue>,
    pub storage: Arc<MemoryStore>,
    pub mail: Arc<CaptureMailer>,
}

impl Harness {
    pub fn new() -> Self {
        let repo = Arc::new(FakeRepo::default());
        let exports = Arc::new(FakeExports::default());
        let accounts = Arc::new(FakeAccounts::default());
        *accounts.resend_at.lock().unwrap() =
            Some(Utc.with_ymd_and_hms(2026, 11, 8, 12, 1, 0).unwrap());
        let consent = Arc::new(FakeConsent(AtomicBool::new(true)));
        let blocks = Arc::new(FakeBlocks::default());
        let photos = Arc::new(FakePhotos::default());
        let clock = FixedClock::at_noon();
        let cache = Arc::new(MemoryCache::new(1000));
        let queue = Arc::new(RecordingQueue::default());
        let storage = Arc::new(MemoryStore::new());
        let mail = Arc::new(CaptureMailer::new());
        let db = Db::connect_lazy(&DbOptions::new("postgres://u:p@127.0.0.1:1/none")).unwrap();
        let cache_dyn: Arc<dyn Cache> = cache.clone();
        let cases = Arc::new(UseCases::new(Components {
            repo: repo.clone(),
            db,
            clock: clock.clone(),
            jobs: queue.clone(),
            limiter: Arc::new(FixedWindow::new(cache_dyn.clone(), "rl")),
            storage: storage.clone(),
            events: Arc::new(NoEvents),
            analytics: Arc::new(NoopAnalytics),
            guards: Arc::new(Guards::new()),
            consumers: Consumers {
                accounts: accounts.clone(),
                consent: consent.clone(),
                blocks: blocks.clone(),
                photos: photos.clone(),
                exports: Arc::new(NoExports),
                admin_index: Arc::new(NoAdminIndex),
            },
            exports_repo: exports.clone(),
            mail: Arc::new(TemplatedMailer::new(
                Renderer::new("/nonexistent"),
                mail.clone(),
            )),
            cache: cache_dyn,
            public_web_url: "https://app.example.test".into(),
        }));
        Self {
            cases,
            repo,
            exports,
            accounts,
            consent,
            blocks,
            photos,
            clock,
            cache,
            queue,
            storage,
            mail,
        }
    }

    /// A harness holding one ACTIVE member `id`.
    pub fn with_user(id: &str) -> Self {
        let h = Self::new();
        h.repo.put(user(id));
        h
    }
}
