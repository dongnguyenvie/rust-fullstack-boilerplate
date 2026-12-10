//! Examples of the test helpers (docs/rust-api-architecture.md, Testing): `TestApp` with a
//! database per test, the fluent assertions, the fakes and the clock. Skipped when
//! `TEST_DATABASE_URL` is unset.

#![allow(clippy::unwrap_used, clippy::expect_used)]

mod common;

use std::time::Duration;

use chrono::Utc;
use common::{TestApp, eventually};
use rb_kernel_testkit::{email, fetch_i64, fetch_string, seed_session, seed_user};
use serde_json::json;

const DAY: Duration = Duration::from_secs(86_400);

fn photo() -> serde_json::Value {
    json!({"filename": "a.jpg", "contentType": "image/jpeg", "fileSize": 4,
        "featureType": "PROFILE_PHOTO", "isPublic": false})
}

#[tokio::test]
async fn upload_confirm_happy_path() {
    let Some(app) = TestApp::new().await else {
        return;
    };
    let member = app.member().await;
    let id = app
        .post("/v1/files/uploads")
        .bearer(&member.token)
        .json(&photo())
        .send()
        .await
        .assert_created()
        .string("upload.file.id");
    let key = fetch_string(
        app.db(),
        "SELECT storage_key FROM files WHERE id=$1::uuid",
        &[(&id).into()],
    )
    .await;
    let confirm = || {
        app.post(&format!("/v1/files/{id}/confirm"))
            .bearer(&member.token)
            .send()
    };

    // not uploaded yet: the object is missing
    app.fakes.storage.assert_missing(&key);
    confirm().await.assert_problem(400, "FILE_MISMATCH");

    app.fakes
        .storage
        .upload(&key, vec![1, 2, 3, 4], "image/jpeg");
    confirm()
        .await
        .assert_ok()
        .assert_json("file.status", "UPLOADED");
    // idempotent
    confirm()
        .await
        .assert_ok()
        .assert_json("file.status", "UPLOADED");
}

#[tokio::test]
async fn presign_rate_limit_sends_retry_after() {
    // ENG-54, ENG-603: the 31st presign in the hour is 429 RATE_LIMITED with retryAfterSeconds in
    // the body and the same seconds in the Retry-After header
    let Some(app) = TestApp::new().await else {
        return;
    };
    let member = app.member().await;
    let presign = || {
        app.post("/v1/files/uploads")
            .bearer(&member.token)
            .json(&photo())
            .send()
    };
    let hour = || Utc::now().timestamp() / 3600;
    let start = hour();
    for _ in 0..30 {
        presign().await.assert_created();
    }
    let r = presign().await;
    if hour() != start {
        return; // the window turned over mid-test
    }
    let r = r.assert_problem(429, "RATE_LIMITED");
    let secs = r
        .lookup("extra.retryAfterSeconds")
        .unwrap()
        .as_u64()
        .unwrap();
    assert!((1..=3600).contains(&secs), "{secs}");
    r.assert_header("retry-after", &secs.to_string());
}

#[tokio::test]
async fn support_request_mails_the_inbox_and_the_requester_and_the_close_reply() {
    const INBOX: &str = "inbox@support.test";
    let Some(app) = TestApp::builder()
        .env("SUPPORT_INBOX_EMAIL", INBOX)
        .run_jobs()
        .build()
        .await
    else {
        return;
    };
    let admin = app.staff("admin").await;
    let member = app.member().await;
    let mail = &app.fakes.mail;

    let id = app
        .post("/v1/support-requests")
        .bearer(&member.token)
        .json(
            &json!({"category": "BUG", "message": "the photo grid never loads for me",
            "locale": "vi"}),
        )
        .send()
        .await
        .assert_created()
        .string("request.id");
    // one copy for staff, one acknowledgement for the signed-in requester
    eventually("inbox copy and acknowledgement mailed", || {
        !mail.to(INBOX).is_empty() && !mail.to(&member.email).is_empty()
    })
    .await;
    mail.assert_sent_times(INBOX, 1);
    mail.assert_sent_times(&member.email, 1);

    // closing with a note and replyToMember mails the requester once more, and only them
    app.post(&format!("/v1/admin/support-requests/{id}/close"))
        .bearer(&admin.token)
        .json(&json!({"note": "fixed in the next release", "replyToMember": true}))
        .send()
        .await
        .assert_ok();
    eventually("reply mailed", || mail.to(&member.email).len() == 2).await;
    mail.assert_sent_times(INBOX, 1);
    app.shutdown().await;
}

#[tokio::test]
async fn campaign_test_send_goes_to_the_admins_own_address() {
    let Some(app) = TestApp::new().await else {
        return;
    };
    let admin = app.staff("admin").await;
    let id = app
        .post("/v1/admin/campaigns")
        .bearer(&admin.token)
        .json(
            &json!({"name": "test-send", "segment": "ALL_OPTED_IN", "subjectEn": "Hello",
            "subjectVi": "Xin chào", "bodyEn": "Body {firstName}",
            "bodyVi": "Nội dung {firstName}"}),
        )
        .send()
        .await
        .assert_created()
        .string("campaign.id");

    app.post(&format!("/v1/admin/campaigns/{id}/test-send"))
        .bearer(&admin.token)
        .json(&json!({"locale": "en"}))
        .send()
        .await
        .assert_ok();

    // the admin provider answered the address; the subject is marked and nothing counts as a delivery
    let mail = app.fakes.mail.assert_sent_times(&admin.email, 1);
    assert!(mail[0].subject.starts_with("[TEST]"), "{}", mail[0].subject);
    let deliveries = fetch_i64(
        app.db(),
        "SELECT count(*) FROM campaign_deliveries WHERE campaign_id=$1::uuid",
        &[(&id).into()],
    )
    .await;
    assert_eq!(deliveries, 0);
}

#[tokio::test]
async fn a_fake_queue_records_the_mail_job_without_running_it() {
    let Some(app) = TestApp::new().await else {
        return;
    };
    app.post("/v1/support-requests")
        .json(
            &json!({"category": "BUG", "message": "the photo grid never loads for me",
            "email": "visitor@example.test"}),
        )
        .send()
        .await
        .assert_created();
    app.fakes.queue.assert_pushed("support.mail");
    app.fakes.mail.assert_nothing_sent();
}

#[tokio::test]
async fn a_session_expires_when_the_clock_travels() {
    // ACC-34: a refresh moves the 30 day expiry; past it the session is gone
    let Some(app) = TestApp::new().await else {
        return;
    };
    let user = seed_user(app.db(), &email("clock")).await;
    let refresh_token = "refresh-token-of-this-test";
    let device = rb_kernel_core::ids::new_string();
    seed_session(
        app.db(),
        &user,
        &device,
        &rb_infra_security::sha256_hex(refresh_token.as_bytes()),
        Utc::now(),
    )
    .await;
    let refresh = |token: String| {
        app.post("/v1/auth/sessions/refresh")
            .json(&json!({"refreshToken": token, "deviceId": device}))
            .send()
    };

    app.fakes.clock.freeze();
    app.fakes.clock.travel(29 * DAY);
    let next = refresh(refresh_token.to_owned())
        .await
        .assert_ok()
        .string("session.refreshToken");

    app.fakes.clock.travel(31 * DAY);
    refresh(next).await.assert_problem(401, "SESSION_REVOKED");
}
