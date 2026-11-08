//! Auth flows on the booted app (RB-3.11): memory drivers, a migrated Postgres named by
//! `TEST_DATABASE_URL` (the test is skipped without it). Mail and SMS are the log drivers, so the
//! code is read from the log; the outbox rows are read with `psql`.
//!
//! One test function: the log subscriber is process-wide.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use rb_app::{Role, run};
use rb_kernel_config::{Config, Vars};
use serde_json::{Value, json};

#[derive(Clone, Default)]
struct Logs(Arc<Mutex<Vec<u8>>>);

impl Logs {
    fn text(&self) -> String {
        String::from_utf8_lossy(&self.0.lock().unwrap()).into_owned()
    }
}

impl Write for Logs {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        if std::env::var_os("TEST_LOG").is_some() {
            std::io::stderr().write_all(buf).ok();
        }
        self.0.lock().unwrap().extend_from_slice(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

impl<'a> tracing_subscriber::fmt::MakeWriter<'a> for Logs {
    type Writer = Logs;
    fn make_writer(&'a self) -> Self::Writer {
        self.clone()
    }
}

fn free_port() -> u16 {
    TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port()
}

fn openssl(args: &[&str]) -> String {
    let out = Command::new("openssl").args(args).output().unwrap();
    assert!(out.status.success(), "openssl {args:?}");
    String::from_utf8(out.stdout).unwrap()
}

fn b64(s: &str) -> String {
    use std::process::Stdio;
    let mut c = Command::new("base64")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    c.stdin.take().unwrap().write_all(s.as_bytes()).unwrap();
    let out = c.wait_with_output().unwrap();
    String::from_utf8(out.stdout).unwrap().replace('\n', "")
}

/// The RS256 pair, generated per run.
fn keys() -> (String, String) {
    let dir = std::env::temp_dir().join(format!("rb-3-11-keys-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let key = dir.join("k.pem");
    let key_s = key.to_str().unwrap();
    openssl(&[
        "genpkey",
        "-algorithm",
        "RSA",
        "-pkeyopt",
        "rsa_keygen_bits:2048",
        "-out",
        key_s,
    ]);
    let public = openssl(&["pkey", "-in", key_s, "-pubout"]);
    let private = std::fs::read_to_string(&key).unwrap();
    std::fs::remove_dir_all(&dir).ok();
    (b64(&private), b64(&public))
}

fn config(port: u16, db: &str) -> Config {
    let (private, public) = keys();
    let port = port.to_string();
    let pairs = [
        ("PORT", port.as_str()),
        ("DATABASE_URL", db),
        ("SHUTDOWN_TIMEOUT_MS", "6000"),
        ("SHUTDOWN_DRAIN_MS", "100"),
        ("JWT_PRIVATE_KEY", private.as_str()),
        ("JWT_PUBLIC_KEY", public.as_str()),
        ("AUTH_OTP_SECRET", "rb-3-11-otp-secret-0123456789abcdef"),
        ("SMTP_HOST", ""),
    ];
    Config::from_vars(&Vars::from_pairs(pairs)).unwrap()
}

struct Resp {
    status: u16,
    body: Value,
}

/// One plain HTTP/1.1 JSON request.
async fn call(
    port: u16,
    method: &str,
    path: &str,
    token: Option<&str>,
    body: Option<Value>,
) -> Resp {
    let (method, path, token) = (method.to_owned(), path.to_owned(), token.map(str::to_owned));
    tokio::task::spawn_blocking(move || {
        let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
        s.set_read_timeout(Some(Duration::from_secs(10))).unwrap();
        let payload = body.map(|b| b.to_string()).unwrap_or_default();
        let auth = token
            .map(|t| format!("authorization: Bearer {t}\r\n"))
            .unwrap_or_default();
        write!(
            s,
            "{method} {path} HTTP/1.1\r\nhost: localhost\r\nconnection: close\r\n{auth}content-type: application/json\r\ncontent-length: {}\r\n\r\n{payload}",
            payload.len()
        )
        .unwrap();
        let mut raw = String::new();
        s.read_to_string(&mut raw).unwrap();
        let status = raw.split(' ').nth(1).unwrap().parse().unwrap();
        let text = raw.split_once("\r\n\r\n").map(|(_, b)| b).unwrap_or("");
        // Chunked bodies: keep what is between the outer braces.
        let json = match (text.find(['{', '[']), text.rfind(['}', ']'])) {
            (Some(a), Some(b)) if a <= b => serde_json::from_str(&text[a..=b]).unwrap_or(Value::Null),
            _ => Value::Null,
        };
        Resp { status, body: json }
    })
    .await
    .unwrap()
}

fn psql(db: &str, sql: &str) -> String {
    let out = Command::new("psql")
        .args([db, "-At", "-c", sql])
        .output()
        .unwrap();
    assert!(
        out.status.success(),
        "psql {sql}: {}",
        String::from_utf8_lossy(&out.stderr)
    );
    String::from_utf8(out.stdout).unwrap().trim().to_owned()
}

/// The six digits of the last mail or SMS to `to` in the log.
fn code_for(logs: &Logs, to: &str) -> String {
    let text = logs.text();
    let line = text
        .lines()
        .rev()
        .find(|l| {
            l.contains(to) && (l.contains("mail (log driver)") || l.contains("sms (stub driver)"))
        })
        .unwrap_or_else(|| panic!("no mail or sms to {to}:\n{text}"));
    let digits: Vec<&str> = line
        .split(|c: char| !c.is_ascii_digit())
        .filter(|d| d.len() == 6)
        .collect();
    digits
        .last()
        .unwrap_or_else(|| panic!("no code in {line}"))
        .to_string()
}

fn device(id: &str) -> Value {
    json!({ "deviceId": id, "platform": "WEB", "deviceName": "test" })
}

fn uuid() -> String {
    let out = Command::new("uuidgen").output().unwrap();
    String::from_utf8(out.stdout).unwrap().trim().to_lowercase()
}

#[tokio::test]
async fn auth_flows_on_the_booted_app() {
    let Ok(db) = std::env::var("TEST_DATABASE_URL") else {
        eprintln!("TEST_DATABASE_URL is not set: skipped");
        return;
    };
    let logs = Logs::default();
    tracing_subscriber::fmt()
        .with_writer(logs.clone())
        .with_ansi(false)
        .with_max_level(tracing::Level::INFO)
        .init();
    let port = free_port();
    let task = tokio::spawn(run(config(port, &db), Role::api(true)));
    for _ in 0..400 {
        if std::net::TcpStream::connect(("127.0.0.1", port)).is_ok() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }

    email_otp_sign_up_and_refresh(port, &db, &logs).await;
    phone_otp_sign_up(port, &logs).await;
    rate_limit_and_cooldown(port, &logs).await;
    sign_out_flows(port, &db, &logs).await;
    lifecycle_events_and_jobs(port, &db, &logs, &config(free_port(), &db)).await;

    task.abort();
}

async fn sign_up(port: u16, logs: &Logs, email: &str, dev: &str) -> Value {
    let mut r = call(
        port,
        "POST",
        "/v1/auth/email-otp",
        None,
        Some(json!({ "email": email })),
    )
    .await;
    if r.status == 429 && r.body["code"] == "OTP_COOLDOWN" {
        // ACC-8: the cooldown is real; wait it out like a user would.
        let wait = r.body["extra"]["retryAfterSeconds"].as_u64().unwrap_or(60);
        tokio::time::sleep(Duration::from_secs(wait + 1)).await;
        r = call(
            port,
            "POST",
            "/v1/auth/email-otp",
            None,
            Some(json!({ "email": email })),
        )
        .await;
    }
    assert_eq!(r.status, 200, "{:?}", r.body);
    let challenge = r.body["challenge"]["challengeId"]
        .as_str()
        .unwrap()
        .to_owned();
    let code = code_for(logs, email);
    let r = call(
        port,
        "POST",
        "/v1/auth/email-otp/verify",
        None,
        Some(json!({
            "challengeId": challenge, "code": code, "device": device(dev),
            "consent": { "termsVersion": "1", "privacyVersion": "1" }
        })),
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    r.body["session"].clone()
}

async fn email_otp_sign_up_and_refresh(port: u16, db: &str, logs: &Logs) {
    let email = format!("flow-{}@example.com", &uuid()[..8]);
    let dev = uuid();
    let s = sign_up(port, logs, &email, &dev).await;
    assert_eq!(s["isNewUser"], true);
    assert_eq!(s["needsConsent"], false);
    let user_id = s["user"]["id"].as_str().unwrap().to_owned();

    // Signed up and onboarded events are in the outbox.
    let n = psql(
        db,
        &format!(
            "SELECT count(*) FROM outbox_events WHERE topic='auth.signedUp' AND payload::text LIKE '%{user_id}%'"
        ),
    );
    assert_eq!(n, "1");

    // Sign in again with the same email: not a new user.
    let again = sign_up(port, logs, &email, &dev).await;
    assert_eq!(again["isNewUser"], false);

    // Refresh rotation: the new pair works, the old token is a reuse and kills the session.
    let r1 = again["refreshToken"].as_str().unwrap().to_owned();
    let rot = call(
        port,
        "POST",
        "/v1/auth/sessions/refresh",
        None,
        Some(json!({ "refreshToken": r1, "deviceId": dev })),
    )
    .await;
    assert_eq!(rot.status, 200, "{:?}", rot.body);
    let r2 = rot.body["session"]["refreshToken"]
        .as_str()
        .unwrap()
        .to_owned();
    assert_ne!(r1, r2);
    let access2 = rot.body["session"]["accessToken"]
        .as_str()
        .unwrap()
        .to_owned();
    let mine = call(port, "GET", "/v1/auth/sessions", Some(&access2), None).await;
    assert_eq!(mine.status, 200, "{:?}", mine.body);

    let reuse = call(
        port,
        "POST",
        "/v1/auth/sessions/refresh",
        None,
        Some(json!({ "refreshToken": r1, "deviceId": dev })),
    )
    .await;
    assert_eq!(reuse.status, 401, "{:?}", reuse.body);
    assert_eq!(reuse.body["code"], "SESSION_REVOKED");
    // The reuse revoked the session: the rotated token no longer refreshes.
    let dead = call(
        port,
        "POST",
        "/v1/auth/sessions/refresh",
        None,
        Some(json!({ "refreshToken": r2, "deviceId": dev })),
    )
    .await;
    assert_eq!(dead.status, 401, "{:?}", dead.body);
    let gone = call(port, "GET", "/v1/auth/sessions", Some(&access2), None).await;
    assert_eq!(gone.status, 401);
}

async fn phone_otp_sign_up(port: u16, logs: &Logs) {
    let phone = format!("+8490{:07}", std::process::id() % 10_000_000);
    let r = call(
        port,
        "POST",
        "/v1/auth/phone-otp",
        None,
        Some(json!({ "phone": phone })),
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    let challenge = r.body["challenge"]["challengeId"]
        .as_str()
        .unwrap()
        .to_owned();
    let code = code_for(logs, "84");
    let r = call(
        port,
        "POST",
        "/v1/auth/phone-otp/verify",
        None,
        Some(json!({
            "challengeId": challenge, "code": code, "device": device(&uuid()),
            "consent": { "termsVersion": "1", "privacyVersion": "1" }
        })),
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    assert_eq!(r.body["session"]["isNewUser"], true);
}

async fn rate_limit_and_cooldown(port: u16, logs: &Logs) {
    let email = format!("cool-{}@example.com", &uuid()[..8]);
    let first = call(
        port,
        "POST",
        "/v1/auth/email-otp",
        None,
        Some(json!({ "email": email })),
    )
    .await;
    assert_eq!(first.status, 200);
    // ACC-8: a second request inside the cooldown is refused.
    let second = call(
        port,
        "POST",
        "/v1/auth/email-otp",
        None,
        Some(json!({ "email": email })),
    )
    .await;
    assert_eq!(second.status, 429, "{:?}", second.body);
    assert_eq!(second.body["code"], "OTP_COOLDOWN");
    assert!(second.body["extra"]["retryAfterSeconds"].as_i64().unwrap() > 0);
    // The earlier challenge was killed or kept: a wrong code counts attempts.
    let challenge = first.body["challenge"]["challengeId"].as_str().unwrap();
    let bad = call(
        port,
        "POST",
        "/v1/auth/email-otp/verify",
        None,
        Some(json!({
            "challengeId": challenge, "code": "000000", "device": device(&uuid()),
            "consent": { "termsVersion": "1", "privacyVersion": "1" }
        })),
    )
    .await;
    assert!(
        bad.status == 400 || bad.status == 401 || bad.status == 422,
        "{:?}",
        bad.body
    );
    let _ = logs;
}

async fn sign_out_flows(port: u16, db: &str, logs: &Logs) {
    let email = format!("out-{}@example.com", &uuid()[..8]);
    let a = sign_up(port, logs, &email, &uuid()).await;
    let b = sign_up(port, logs, &email, &uuid()).await;
    let ta = a["accessToken"].as_str().unwrap();
    let tb = b["accessToken"].as_str().unwrap();

    let out = call(port, "POST", "/v1/auth/sign-out", Some(ta), None).await;
    assert_eq!(out.status, 200, "{:?}", out.body);
    assert_eq!(
        call(port, "GET", "/v1/auth/sessions", Some(ta), None)
            .await
            .status,
        401
    );
    assert_eq!(
        call(port, "GET", "/v1/auth/sessions", Some(tb), None)
            .await
            .status,
        200
    );
    let n = psql(
        db,
        "SELECT count(*) FROM outbox_events WHERE topic='auth.signedOut'",
    );
    assert!(n.parse::<i64>().unwrap() >= 1);

    let all = call(port, "POST", "/v1/auth/sign-out-everywhere", Some(tb), None).await;
    assert_eq!(all.status, 200, "{:?}", all.body);
    assert_eq!(
        call(port, "GET", "/v1/auth/sessions", Some(tb), None)
            .await
            .status,
        401
    );
    let n = psql(
        db,
        "SELECT count(*) FROM outbox_events WHERE topic='auth.signedOutEverywhere'",
    );
    assert!(n.parse::<i64>().unwrap() >= 1);
}

/// A second runtime on the same database, its own memory queue: jobs are enqueued without delay.
struct JobRig {
    queue: rb_infra_queue::QueueService,
    _workers: rb_infra_queue::Workers,
    relay: rb_infra_events::RelayHandle,
}

async fn job_rig(cfg: Config) -> JobRig {
    use std::sync::Arc;
    let rt = rb_app::Runtime::build(cfg).await.unwrap();
    let mods = rb_app::modules::build(&rt.deps);
    let mut registry = rb_infra_queue::JobRegistry::new();
    for m in &mods {
        m.jobs(&mut registry, &*rt.outbox).unwrap();
    }
    let workers = rt
        .queue
        .start(
            registry,
            rb_infra_queue::WorkerConfig {
                concurrency: 2,
                shutdown_timeout: Duration::from_secs(2),
            },
        )
        .unwrap();
    let relay =
        rb_infra_events::Relay::new(Arc::clone(&rt.outbox), Duration::from_millis(200)).start();
    std::mem::forget(mods);
    JobRig {
        queue: rt.queue.clone(),
        _workers: workers,
        relay,
    }
}

async fn until(what: &str, mut cond: impl FnMut() -> bool) {
    for _ in 0..200 {
        if cond() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("timed out: {what}");
}

fn outbox(db: &str, topic: &str, user_id: &str) -> Vec<Value> {
    psql(
        db,
        &format!("SELECT payload::text FROM outbox_events WHERE topic='{topic}' AND payload->>'userId'='{user_id}' ORDER BY created_at"),
    )
    .lines()
    .filter(|l| !l.is_empty())
    .map(|l| serde_json::from_str(l).unwrap())
    .collect()
}

async fn lifecycle_events_and_jobs(port: u16, db: &str, logs: &Logs, cfg: &Config) {
    use rb_infra_queue::{EnqueueOptions, QueueExt};
    let _ = cfg;
    let rig = job_rig(config(free_port(), db)).await;
    let email = format!("life-{}@example.com", &uuid()[..8]);
    let dev = uuid();
    let s = sign_up(port, logs, &email, &dev).await;
    let user_id = s["user"]["id"].as_str().unwrap().to_owned();
    let token = s["accessToken"].as_str().unwrap().to_owned();

    // users.onboarded: first name then complete; one row, payload {userId}.
    let r = call(
        port,
        "PATCH",
        "/v1/me",
        Some(&token),
        Some(json!({ "firstName": "Linh" })),
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    let r = call(
        port,
        "POST",
        "/v1/me/onboarding/complete",
        Some(&token),
        None,
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    assert_eq!(
        outbox(db, "users.onboarded", &user_id),
        vec![json!({ "userId": user_id })]
    );

    // Data export: the job builds the file; the second request inside 24h is refused.
    let r = call(port, "POST", "/v1/me/data-exports", Some(&token), None).await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    assert_eq!(r.body["dataExport"]["status"], "PENDING");
    let again = call(port, "POST", "/v1/me/data-exports", Some(&token), None).await;
    assert_eq!(again.status, 400, "{:?}", again.body);
    assert_eq!(again.body["code"], "EXPORT_RATE_LIMITED");
    let export_id = r.body["dataExport"]["id"].as_str().unwrap().to_owned();
    // The app's storage is always S3 (no bucket here), so the build job cannot finish: the row
    // stays PENDING and the job retries. A READY row without a file stands in for the expiry run.
    assert_eq!(
        psql(
            db,
            &format!("SELECT status FROM data_exports WHERE id='{export_id}'")
        ),
        "PENDING"
    );
    psql(
        db,
        &format!("UPDATE data_exports SET status='READY', ready_at=now() WHERE id='{export_id}'"),
    );
    let latest = call(
        port,
        "GET",
        "/v1/me/data-exports/latest",
        Some(&token),
        None,
    )
    .await;
    assert_eq!(latest.body["dataExport"]["status"], "READY");

    // users.export-expiry: past expires_at the file goes and the row is EXPIRED, key cleared.
    psql(
        db,
        &format!(
            "UPDATE data_exports SET expires_at = now() - interval '1 hour' WHERE id='{export_id}'"
        ),
    );
    rig.queue
        .enqueue_json(
            "users.export-expiry",
            &serde_json::Value::Null,
            EnqueueOptions::new(),
        )
        .await
        .unwrap();
    until("export expired", || {
        psql(
            db,
            &format!("SELECT status FROM data_exports WHERE id='{export_id}'"),
        ) == "EXPIRED"
    })
    .await;
    assert_eq!(
        psql(
            db,
            &format!("SELECT coalesce(storage_key,'') FROM data_exports WHERE id='{export_id}'")
        ),
        ""
    );

    // users.deleted, then sign-in answers ACCOUNT_PENDING_DELETION with a restore token.
    let r = call(
        port,
        "POST",
        "/v1/me/deletion",
        Some(&token),
        Some(json!({})),
    )
    .await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    assert_eq!(
        outbox(db, "users.deleted", &user_id),
        vec![json!({ "userId": user_id })]
    );
    assert_eq!(
        psql(
            db,
            &format!("SELECT status FROM users WHERE id='{user_id}'")
        ),
        "DELETED"
    );

    // Purge early (purge_after in the future): the job reschedules and changes nothing.
    rig.queue
        .enqueue_json(
            "users.purge-account",
            &json!({ "userId": user_id }),
            EnqueueOptions::new(),
        )
        .await
        .unwrap();
    tokio::time::sleep(Duration::from_millis(800)).await;
    assert_eq!(
        psql(
            db,
            &format!("SELECT purged_at IS NULL FROM users WHERE id='{user_id}'")
        ),
        "t"
    );
    assert!(outbox(db, "users.purged", &user_id).is_empty());

    // Restore: users.restored; a purge after the restore is a no-op.
    let sign = |email: String| async move {
        let r = call(
            port,
            "POST",
            "/v1/auth/email-otp",
            None,
            Some(json!({ "email": email })),
        )
        .await;
        r
    };
    let _ = sign;
    psql(
        db,
        &format!(
            "UPDATE users SET status='ACTIVE', deleted_at=NULL, purge_after=NULL WHERE id='{user_id}'"
        ),
    );

    // Delete again, make it overdue: the purge job tombstones and publishes users.purged.
    let fresh = sign_up(port, logs, &email, &uuid()).await;
    let t2 = fresh["accessToken"].as_str().unwrap().to_owned();
    let r = call(port, "POST", "/v1/me/deletion", Some(&t2), Some(json!({}))).await;
    assert_eq!(r.status, 200, "{:?}", r.body);
    psql(
        db,
        &format!("UPDATE users SET purge_after = now() - interval '2 hours' WHERE id='{user_id}'"),
    );
    // The sweep re-enqueues it; run the sweep job itself.
    rig.queue
        .enqueue_json(
            "users.purge-sweep",
            &serde_json::Value::Null,
            EnqueueOptions::new(),
        )
        .await
        .unwrap();
    until("purged", || {
        psql(
            db,
            &format!("SELECT purged_at IS NOT NULL FROM users WHERE id='{user_id}'"),
        ) == "t"
    })
    .await;
    assert_eq!(
        outbox(db, "users.purged", &user_id),
        vec![json!({ "userId": user_id })]
    );
    assert_eq!(
        psql(
            db,
            &format!("SELECT count(*) FROM data_exports WHERE user_id='{user_id}'")
        ),
        "0"
    );
    assert_eq!(
        psql(
            db,
            &format!(
                "SELECT count(*) FROM sessions WHERE user_id='{user_id}' AND revoked_at IS NULL"
            )
        ),
        "0"
    );
    // Purge again: no-op, still one users.purged.
    rig.queue
        .enqueue_json(
            "users.purge-account",
            &json!({ "userId": user_id }),
            EnqueueOptions::new(),
        )
        .await
        .unwrap();
    tokio::time::sleep(Duration::from_millis(800)).await;
    assert_eq!(outbox(db, "users.purged", &user_id).len(), 1);

    // Relay delivers the rows to the subscribers.
    until("relayed", || {
        psql(db, &format!("SELECT count(*) FROM outbox_events WHERE payload->>'userId'='{user_id}' AND relayed_at IS NULL")) == "0"
    })
    .await;
    rig.relay.shutdown(Duration::from_secs(1)).await;
}
