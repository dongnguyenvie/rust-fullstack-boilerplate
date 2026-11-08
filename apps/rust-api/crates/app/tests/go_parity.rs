//! Go vs Rust: `appStatus`, `legalDocumentVersions` and `legalDocument` answer the same on the same
//! data (RB-1.30). Needs both APIs running against one migrated, seeded database, so it is skipped
//! unless `GO_API_PORT` and `RUST_API_PORT` are set. Start the Go API with `TZ=UTC` (it prints
//! timestamps in the server's zone; the instant is the same, the text is not).

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::Duration;

fn get(port: u16, path: &str) -> (u16, String) {
    send(port, "GET", path, None)
}

fn send(port: u16, method: &str, path: &str, token: Option<&str>) -> (u16, String) {
    let mut s = TcpStream::connect(("127.0.0.1", port)).expect("connect");
    s.set_read_timeout(Some(Duration::from_secs(10)))
        .expect("timeout");
    let auth = token
        .map(|t| format!("authorization: Bearer {t}\r\n"))
        .unwrap_or_default();
    let len = if method == "GET" {
        ""
    } else {
        "content-length: 0\r\n"
    };
    write!(
        s,
        "{method} {path} HTTP/1.1\r\nhost: localhost\r\n{auth}{len}connection: close\r\n\r\n"
    )
    .expect("write");
    let mut raw = String::new();
    s.read_to_string(&mut raw).expect("read");
    let status = raw
        .split(' ')
        .nth(1)
        .and_then(|c| c.parse().ok())
        .expect("status");
    let (head, body) = raw.split_once("\r\n\r\n").unwrap_or((raw.as_str(), ""));
    let body = if head.to_lowercase().contains("transfer-encoding: chunked") {
        dechunk(body)
    } else {
        body.to_owned()
    };
    (status, body)
}

/// The first JSON paths where `a` and `b` differ (empty when equal), to read a failure.
fn json_diff(path: &str, a: &serde_json::Value, b: &serde_json::Value, out: &mut Vec<String>) {
    use serde_json::Value::{Array, Object};
    match (a, b) {
        (Object(x), Object(y)) => {
            for k in x.keys().chain(y.keys().filter(|k| !x.contains_key(*k))) {
                json_diff(
                    &format!("{path}.{k}"),
                    x.get(k).unwrap_or(&serde_json::Value::Null),
                    y.get(k).unwrap_or(&serde_json::Value::Null),
                    out,
                );
            }
        }
        (Array(x), Array(y)) if x.len() == y.len() => {
            for (i, (p, q)) in x.iter().zip(y).enumerate() {
                json_diff(&format!("{path}[{i}]"), p, q, out);
            }
        }
        // `0` and `0.0` are the same number on the wire.
        (serde_json::Value::Number(x), serde_json::Value::Number(y))
            if x.as_f64() == y.as_f64() => {}
        // Go trims a trailing zero of an instant: the same instant in other text is equal.
        (serde_json::Value::String(x), serde_json::Value::String(y))
            if matches!(
                (
                    chrono::DateTime::parse_from_rfc3339(x),
                    chrono::DateTime::parse_from_rfc3339(y)
                ),
                (Ok(p), Ok(q)) if p == q
            ) => {}
        _ if a != b => out.push(format!("{path}: go {a} rust {b}")),
        _ => {}
    }
}

/// The payload of a `Transfer-Encoding: chunked` body (Go chunks the larger answers).
fn dechunk(mut rest: &str) -> String {
    let mut out = String::new();
    while let Some((size, tail)) = rest.split_once("\r\n") {
        let n = usize::from_str_radix(size.trim(), 16).unwrap_or(0);
        if n == 0 || tail.len() < n {
            break;
        }
        out.push_str(&tail[..n]);
        rest = tail[n..].trim_start_matches("\r\n");
    }
    out
}

fn port(var: &str) -> Option<u16> {
    std::env::var(var).ok()?.parse().ok()
}

#[test]
fn go_and_rust_answer_the_same() {
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    for path in [
        "/v1/app/status",
        "/v1/app/status?platform=IOS&version=1.0.0",
        "/v1/app/status?platform=ANDROID&version=99.0.0",
        "/v1/app/status?platform=WEB",
        "/v1/legal-documents",
        "/v1/legal-documents/TERMS",
        "/v1/legal-documents/TERMS?locale=vi",
        "/v1/legal-documents/PRIVACY?locale=en",
        "/v1/legal-documents/COMMUNITY_GUIDELINES",
    ] {
        let (a, b) = (get(go, path), get(rs, path));
        assert_eq!(a.0, 200, "{path}: go {a:?}");
        let (ja, jb): (serde_json::Value, serde_json::Value) = (
            serde_json::from_str(&a.1).expect("go json"),
            serde_json::from_str(&b.1).expect("rust json"),
        );
        assert_eq!(a.0, b.0, "{path}");
        assert_eq!(ja, jb, "{path}");
    }
    // A refusal: the same status and `code`; the wording of `detail` and `errors` differs
    // (filed as a task fix).
    for path in ["/v1/app/status?platform=PLAN9", "/v1/legal-documents/NOPE"] {
        let (a, b) = (get(go, path), get(rs, path));
        let code =
            |t: &str| serde_json::from_str::<serde_json::Value>(t).expect("json")["code"].clone();
        assert_eq!((a.0, code(&a.1)), (b.0, code(&b.1)), "{path}");
    }
}

/// Users and auth, Go vs Rust on one database and one JWT key pair (RB-3.10): a member seeded
/// in Postgres and a token minted here are accepted by both APIs, and the read operations and the
/// refusals answer the same. Needs `GO_API_PORT`, `RUST_API_PORT`, `TEST_DATABASE_URL`,
/// `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY` (the two APIs started with the same pair).
#[tokio::test]
async fn go_and_rust_users_and_auth_answer_the_same() {
    use rb_infra_security::{Claims, JwtProvider, TokenProvider};
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    let (Some(db), Ok(private), Ok(public)) = (
        rb_kernel_testkit::db(),
        std::env::var("JWT_PRIVATE_KEY"),
        std::env::var("JWT_PUBLIC_KEY"),
    ) else {
        eprintln!("skipped: set TEST_DATABASE_URL, JWT_PRIVATE_KEY and JWT_PUBLIC_KEY");
        return;
    };
    let email = rb_kernel_testkit::email("parity");
    let user = rb_kernel_testkit::seed_user(&db, &email).await;
    sqlx::query("UPDATE users SET first_name = 'Parity', onboarding_completed_at = now() WHERE id = $1::uuid")
        .bind(&user)
        .execute(db.pool())
        .await
        .unwrap();
    for doc in ["TERMS", "PRIVACY"] {
        sqlx::query(
            "INSERT INTO consents (id, user_id, document, version) VALUES ($1::uuid, $2::uuid, $3, '1')",
        )
        .bind(rb_kernel_core::ids::new_string())
        .bind(&user)
        .bind(doc)
        .execute(db.pool())
        .await
        .unwrap();
    }
    let hash = rb_infra_security::sha256_hex(rb_kernel_core::ids::new_string().as_bytes());
    let device = rb_kernel_core::ids::new_string();
    let session =
        rb_kernel_testkit::seed_session(&db, &user, &device, &hash, chrono::Utc::now()).await;
    let jwt = JwtProvider::new(&private, &public).unwrap();
    let mut claims = Claims::new(&user, &session, "member");
    claims.id = rb_kernel_core::ids::new_string();
    claims.issued_at = Some(chrono::Utc::now());
    let token = jwt
        .issue(claims, chrono::TimeDelta::minutes(10))
        .unwrap()
        .value;

    let call = |port: u16, m: &str, path: &str, t: Option<&str>| {
        let (status, body) = send(port, m, path, t);
        (
            status,
            serde_json::from_str::<serde_json::Value>(&body).unwrap_or_default(),
        )
    };
    // success: the same status and body
    for path in [
        "/v1/me".to_owned(),
        "/v1/me/identities".to_owned(),
        "/v1/me/data-exports/latest".to_owned(),
        format!("/v1/members/{user}"),
        "/v1/auth/phone-countries".to_owned(),
    ] {
        let (a, b) = (
            call(go, "GET", &path, Some(&token)),
            call(rs, "GET", &path, Some(&token)),
        );
        assert_eq!(a.0, 200, "{path}: go {a:?}");
        let mut diffs = Vec::new();
        json_diff("", &a.1, &b.1, &mut diffs);
        assert!(a.0 == b.0 && diffs.is_empty(), "{path}: {diffs:?}");
    }
    // the directory: the same rows and flags; the cursor is opaque (Go trims a trailing zero of
    // the instant), so each side must take the other's cursor and answer the same next page
    let (a, b) = (
        call(go, "GET", "/v1/members?first=3", Some(&token)),
        call(rs, "GET", "/v1/members?first=3", Some(&token)),
    );
    assert_eq!(a.0, 200, "go {a:?}");
    assert_eq!(a.1["data"], b.1["data"]);
    assert_eq!(
        a.1["pageInfo"]["hasNextPage"],
        b.1["pageInfo"]["hasNextPage"]
    );
    let next = |from: &serde_json::Value, to: u16| {
        let c = from["pageInfo"]["endCursor"].as_str().unwrap();
        call(
            to,
            "GET",
            &format!("/v1/members?first=3&after={c}"),
            Some(&token),
        )
    };
    let (go_after_rust_cursor, rs_after_go_cursor) = (next(&b.1, go), next(&a.1, rs));
    assert_eq!(go_after_rust_cursor.0, 200, "{go_after_rust_cursor:?}");
    assert_eq!(rs_after_go_cursor.0, 200, "{rs_after_go_cursor:?}");
    assert_eq!(go_after_rust_cursor.1["data"], rs_after_go_cursor.1["data"]);
    // the sessions list: the same rows (the instants are the stored ones)
    let (a, b) = (
        call(go, "GET", "/v1/auth/sessions", Some(&token)),
        call(rs, "GET", "/v1/auth/sessions", Some(&token)),
    );
    assert_eq!(a.0, 200, "go {a:?}");
    assert_eq!(a.1["sessions"][0]["id"], b.1["sessions"][0]["id"]);
    assert_eq!(
        a.1["sessions"][0]["isCurrent"],
        b.1["sessions"][0]["isCurrent"]
    );
    // refusals: the same status and code
    let missing = rb_kernel_core::ids::new_string();
    for (m, path, t) in [
        ("GET", "/v1/me".to_owned(), None),
        ("GET", "/v1/me".to_owned(), Some("not-a-jwt")),
        ("GET", "/v1/auth/sessions".to_owned(), None),
        (
            "GET",
            format!("/v1/members/{missing}"),
            Some(token.as_str()),
        ),
        (
            "DELETE",
            format!("/v1/auth/sessions/{missing}"),
            Some(token.as_str()),
        ),
    ] {
        let (a, b) = (call(go, m, &path, t), call(rs, m, &path, t));
        assert_eq!(
            (a.0, &a.1["code"]),
            (b.0, &b.1["code"]),
            "{m} {path}: go {a:?} rust {b:?}"
        );
    }
}

/// The demo modules (photos, chats, moderation, subscriptions, safety): the read operations of a
/// member with a photo, a conversation and a message answer the same on both APIs, and the refusals
/// carry the same status and code (RB-7.9). Same environment as the test above.
#[tokio::test]
async fn go_and_rust_demo_modules_answer_the_same() {
    use rb_infra_security::{Claims, JwtProvider, TokenProvider};
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    let (Some(db), Ok(private), Ok(public)) = (
        rb_kernel_testkit::db(),
        std::env::var("JWT_PRIVATE_KEY"),
        std::env::var("JWT_PUBLIC_KEY"),
    ) else {
        eprintln!("skipped: set TEST_DATABASE_URL, JWT_PRIVATE_KEY and JWT_PUBLIC_KEY");
        return;
    };
    let jwt = JwtProvider::new(&private, &public).unwrap();
    let member = |tag: &'static str| {
        let db = &db;
        let jwt = &jwt;
        async move {
            let id = rb_kernel_testkit::seed_user(db, &rb_kernel_testkit::email(tag)).await;
            sqlx::query("UPDATE users SET first_name = $2, onboarding_completed_at = now() WHERE id = $1::uuid")
                .bind(&id)
                .bind(tag)
                .execute(db.pool())
                .await
                .unwrap();
            for doc in ["TERMS", "PRIVACY"] {
                sqlx::query(
                    "INSERT INTO consents (id, user_id, document, version) VALUES ($1::uuid, $2::uuid, $3, '1')",
                )
                .bind(rb_kernel_core::ids::new_string())
                .bind(&id)
                .bind(doc)
                .execute(db.pool())
                .await
                .unwrap();
            }
            let hash = rb_infra_security::sha256_hex(rb_kernel_core::ids::new_string().as_bytes());
            let session = rb_kernel_testkit::seed_session(
                db,
                &id,
                &rb_kernel_core::ids::new_string(),
                &hash,
                chrono::Utc::now(),
            )
            .await;
            let mut claims = Claims::new(&id, &session, "member");
            claims.id = rb_kernel_core::ids::new_string();
            claims.issued_at = Some(chrono::Utc::now());
            let token = jwt
                .issue(claims, chrono::TimeDelta::minutes(10))
                .unwrap()
                .value;
            (id, token)
        }
    };
    let (me, token) = member("parity-a").await;
    let (other, _) = member("parity-b").await;

    // a photo, a conversation and one message, written straight to the tables both APIs read
    let file = rb_kernel_core::ids::new_string();
    sqlx::query(
        "INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, \
         content_type, size_bytes, updated_at) \
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'k', 'b', 0, 10, 20, 'image/jpeg', 100, now())",
    )
    .bind(rb_kernel_core::ids::new_string())
    .bind(&me)
    .bind(&file)
    .execute(db.pool())
    .await
    .unwrap();
    let (lo, hi) = if me < other {
        (&me, &other)
    } else {
        (&other, &me)
    };
    let cid = rb_kernel_core::ids::new_string();
    sqlx::query(
        "INSERT INTO conversations (id, user_low_id, user_high_id, updated_at) \
         VALUES ($1::uuid, $2::uuid, $3::uuid, now())",
    )
    .bind(&cid)
    .bind(lo)
    .bind(hi)
    .execute(db.pool())
    .await
    .unwrap();
    for u in [&me, &other] {
        sqlx::query("INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1::uuid, $2::uuid)")
            .bind(&cid)
            .bind(u)
            .execute(db.pool())
            .await
            .unwrap();
    }
    let mid = rb_kernel_core::ids::new_string();
    sqlx::query(
        "INSERT INTO messages (id, conversation_id, sender_id, kind, text, client_message_id) \
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'TEXT', 'hello', 'parity-1')",
    )
    .bind(&mid)
    .bind(&cid)
    .bind(&other)
    .execute(db.pool())
    .await
    .unwrap();
    sqlx::query("UPDATE conversations SET last_message_id = $2::uuid, last_message_at = now() WHERE id = $1::uuid")
        .bind(&cid)
        .bind(&mid)
        .execute(db.pool())
        .await
        .unwrap();

    // a presigned URL carries a per-signer query (order, checksum mode, signature): compare it up
    // to the query
    fn bare(v: &mut serde_json::Value) {
        match v {
            serde_json::Value::Object(o) => o.iter_mut().for_each(|(k, x)| {
                if k == "url" || k.ends_with("Url") {
                    if let Some(u) = x.as_str() {
                        *x = u.split('?').next().unwrap_or_default().into();
                    }
                } else {
                    bare(x);
                }
            }),
            serde_json::Value::Array(a) => a.iter_mut().for_each(bare),
            _ => {}
        }
    }
    let call = |port: u16, m: &str, path: &str, t: Option<&str>| {
        let (status, body) = send(port, m, path, t);
        let mut v = serde_json::from_str::<serde_json::Value>(&body).unwrap_or_default();
        bare(&mut v);
        (status, v)
    };
    // success: the same status and body (ids and stored instants are the rows written above)
    for path in [
        "/v1/photos".to_owned(),
        format!("/v1/members/{me}/photos"),
        "/v1/conversations/unread-summary".to_owned(),
        format!("/v1/conversations/{cid}"),
        format!("/v1/conversations/{cid}/messages"),
        "/v1/moderation/notices".to_owned(),
        "/v1/subscriptions/me".to_owned(),
        "/v1/subscriptions/products".to_owned(),
    ] {
        let (a, b) = (
            call(go, "GET", &path, Some(&token)),
            call(rs, "GET", &path, Some(&token)),
        );
        assert_eq!(a.0, 200, "{path}: go {a:?}");
        assert_eq!(a, b, "{path}");
    }
    // the conversation list: the same rows
    let (a, b) = (
        call(go, "GET", "/v1/conversations?first=5", Some(&token)),
        call(rs, "GET", "/v1/conversations?first=5", Some(&token)),
    );
    assert_eq!(a.0, 200, "go {a:?}");
    assert_eq!(a.1["data"], b.1["data"]);
    // refusals: the same status and code
    let missing = rb_kernel_core::ids::new_string();
    for (m, path, t) in [
        ("GET", "/v1/photos".to_owned(), None),
        ("GET", "/v1/conversations".to_owned(), None),
        ("GET", "/v1/subscriptions/me".to_owned(), None),
        (
            "GET",
            format!("/v1/conversations/{missing}"),
            Some(token.as_str()),
        ),
        (
            "GET",
            format!("/v1/conversations/{missing}/messages"),
            Some(token.as_str()),
        ),
        (
            "DELETE",
            format!("/v1/photos/{missing}"),
            Some(token.as_str()),
        ),
        (
            "POST",
            format!("/v1/messages/{missing}/unsend"),
            Some(token.as_str()),
        ),
        (
            "GET",
            "/v1/admin/moderation/reports".to_owned(),
            Some(token.as_str()),
        ),
    ] {
        let (a, b) = (call(go, m, &path, t), call(rs, m, &path, t));
        assert_eq!(
            (a.0, &a.1["code"]),
            (b.0, &b.1["code"]),
            "{m} {path}: go {a:?} rust {b:?}"
        );
    }
}

/// `GET /v1/realtime`: a missing, malformed or protocol-offered bad token is refused with the same
/// status and code by both APIs before any upgrade (RB-6.2; ENG-36).
#[test]
fn go_and_rust_refuse_a_bad_socket_token_the_same() {
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    let ask = |port: u16, extra: &str| {
        let mut s = TcpStream::connect(("127.0.0.1", port)).expect("connect");
        s.set_read_timeout(Some(Duration::from_secs(2)))
            .expect("timeout");
        write!(
            s,
            "GET /v1/realtime HTTP/1.1\r\nhost: localhost\r\nconnection: Upgrade\r\nupgrade: websocket\r\nsec-websocket-version: 13\r\nsec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==\r\n{extra}\r\n"
        )
        .expect("write");
        let mut raw = String::new();
        s.read_to_string(&mut raw).ok();
        let status: u16 = raw
            .split(' ')
            .nth(1)
            .and_then(|c| c.parse().ok())
            .expect("status");
        let body = raw.split_once("\r\n\r\n").map_or("", |(_, b)| b);
        let json = match (body.find('{'), body.rfind('}')) {
            (Some(a), Some(b)) if a <= b => {
                serde_json::from_str::<serde_json::Value>(&body[a..=b]).unwrap_or_default()
            }
            _ => serde_json::Value::Null,
        };
        (status, json["code"].clone())
    };
    for extra in [
        "",
        "authorization: Bearer not-a-jwt\r\n",
        "sec-websocket-protocol: app.realtime.v1, bearer.not-a-jwt\r\n",
        "sec-websocket-protocol: app.realtime.v1\r\n",
    ] {
        let (a, b) = (ask(go, extra), ask(rs, extra));
        assert_eq!(a.0, 401, "go {extra:?}: {a:?}");
        assert_eq!(a, b, "{extra:?}: go {a:?} rust {b:?}");
    }
}

/// The admin console, Go vs Rust on one database and one JWT key pair (RB-4.6): a staff account
/// per role seeded in Postgres with a token minted here is accepted by both APIs; the read
/// operations answer the same body and the RBAC refusals the same status and `code`. Needs the
/// variables of the users test above.
#[tokio::test]
async fn go_and_rust_admin_answer_the_same() {
    use rb_infra_security::{AUDIENCE_ADMIN, Claims, JwtProvider, TokenProvider};
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    let (Some(db), Ok(private), Ok(public)) = (
        rb_kernel_testkit::db(),
        std::env::var("JWT_PRIVATE_KEY"),
        std::env::var("JWT_PUBLIC_KEY"),
    ) else {
        eprintln!("skipped: set TEST_DATABASE_URL, JWT_PRIVATE_KEY and JWT_PUBLIC_KEY");
        return;
    };
    let jwt = JwtProvider::new(&private, &public).unwrap();
    let mint = |sub: &str, session: &str, audience: &str| {
        let mut claims = Claims::new(sub, session, audience);
        claims.id = rb_kernel_core::ids::new_string();
        claims.issued_at = Some(chrono::Utc::now());
        jwt.issue(claims, chrono::TimeDelta::minutes(10))
            .unwrap()
            .value
    };
    // One staff account per role: enrolled (any secret text), a live session.
    let mut tokens = Vec::new();
    for role in ["admin", "moderator"] {
        let id = rb_kernel_testkit::seed_staff(
            &db,
            &rb_kernel_testkit::email(&format!("parity-{role}")),
            role,
            "x",
            Some("secret"),
        )
        .await;
        let session =
            rb_kernel_testkit::seed_staff_session(&db, &id, &rb_kernel_core::ids::new_string())
                .await;
        tokens.push((role, mint(&id, &session, AUDIENCE_ADMIN)));
    }
    let member =
        rb_kernel_testkit::seed_user(&db, &rb_kernel_testkit::email("parity-member")).await;
    let member_token = mint(&member, &rb_kernel_core::ids::new_string(), "member");
    let admin_token = tokens[0].1.clone();

    let call = |port: u16, m: &str, path: &str, t: Option<&str>| {
        let (status, body) = send(port, m, path, t);
        (
            status,
            serde_json::from_str::<serde_json::Value>(&body).unwrap_or_default(),
        )
    };
    // Reads as admin: the same status and body (a Go token is accepted by Rust and back: the
    // same token is sent to both).
    let reads = [
        "/v1/admin/me".to_owned(),
        "/v1/admin/accounts".to_owned(),
        "/v1/admin/app-config".to_owned(),
        "/v1/admin/legal-documents/TERMS".to_owned(),
        "/v1/admin/audit-log?first=5".to_owned(),
        "/v1/admin/users?first=3".to_owned(),
        format!("/v1/admin/users/{member}"),
        "/v1/admin/metrics?from=2026-01-01&to=2026-01-07&metrics=SIGN_UPS,DAU".to_owned(),
    ];
    for path in &reads {
        let (a, b) = (
            call(go, "GET", path, Some(&admin_token)),
            call(rs, "GET", path, Some(&admin_token)),
        );
        assert_eq!(a.0, 200, "{path}: go {a:?}");
        let (mut ga, mut gb) = (a.1.clone(), b.1.clone());
        // The moderation `reports` section waits for RB-7.7 (adapters/admin_users.rs: Rust
        // answers null); compare the other sections.
        for v in [&mut ga, &mut gb] {
            if let Some(sections) = v.get_mut("sections").and_then(|s| s.as_object_mut()) {
                sections.remove("reports");
            }
        }
        let mut diffs = Vec::new();
        json_diff("", &ga, &gb, &mut diffs);
        assert!(
            a.0 == b.0 && diffs.is_empty(),
            "{path}: {} differences, first: {:?}",
            diffs.len(),
            &diffs[..diffs.len().min(5)]
        );
    }
    // Reads as a moderator: whatever the role allows or refuses, both agree.
    for (role, token) in &tokens {
        for path in &reads {
            let (a, b) = (
                call(go, "GET", path, Some(token)),
                call(rs, "GET", path, Some(token)),
            );
            assert_eq!(
                (a.0, &a.1["code"]),
                (b.0, &b.1["code"]),
                "{role} {path}: go {a:?} rust {b:?}"
            );
        }
    }
    // Refusals: no token, a member token, a bad token, an unknown target, a bad range.
    let missing = rb_kernel_core::ids::new_string();
    let cases = [
        ("GET", "/v1/admin/me".to_owned(), None),
        (
            "GET",
            "/v1/admin/me".to_owned(),
            Some(member_token.as_str()),
        ),
        ("GET", "/v1/admin/accounts".to_owned(), Some("not-a-jwt")),
        (
            "GET",
            format!("/v1/admin/users/{missing}"),
            Some(admin_token.as_str()),
        ),
        (
            "POST",
            format!("/v1/admin/accounts/{missing}/disable"),
            Some(admin_token.as_str()),
        ),
        (
            "GET",
            "/v1/admin/metrics?from=2026-02-01&to=2026-01-01&metrics=DAU".to_owned(),
            Some(admin_token.as_str()),
        ),
    ];
    for (m, path, t) in cases {
        let (a, b) = (call(go, m, &path, t), call(rs, m, &path, t));
        assert_eq!(
            (a.0, &a.1["code"]),
            (b.0, &b.1["code"]),
            "{m} {path}: go {a:?} rust {b:?}"
        );
    }
}

/// Files, support and notifications (RB-5.7): the member reads (notification preferences,
/// marketing consent, push tokens) answer the same on both APIs, and the refusals (no token, bad
/// bodies, unknown file or request ids) carry the same status and code. Same environment as the
/// users and auth test above. Needs both APIs running; not run on the machine of RB-5.7 (no Go 1.27
/// toolchain or disk for a second API build), so it only compiles there.
#[tokio::test]
async fn go_and_rust_files_support_notifications_answer_the_same() {
    use rb_infra_security::{Claims, JwtProvider, TokenProvider};
    let (Some(go), Some(rs)) = (port("GO_API_PORT"), port("RUST_API_PORT")) else {
        eprintln!("skipped: set GO_API_PORT and RUST_API_PORT (both APIs on one seeded database)");
        return;
    };
    let (Some(db), Ok(private), Ok(public)) = (
        rb_kernel_testkit::db(),
        std::env::var("JWT_PRIVATE_KEY"),
        std::env::var("JWT_PUBLIC_KEY"),
    ) else {
        eprintln!("skipped: set TEST_DATABASE_URL, JWT_PRIVATE_KEY and JWT_PUBLIC_KEY");
        return;
    };
    let user = rb_kernel_testkit::seed_user(&db, &rb_kernel_testkit::email("parity")).await;
    let hash = rb_infra_security::sha256_hex(rb_kernel_core::ids::new_string().as_bytes());
    let device = rb_kernel_core::ids::new_string();
    let session =
        rb_kernel_testkit::seed_session(&db, &user, &device, &hash, chrono::Utc::now()).await;
    let jwt = JwtProvider::new(&private, &public).unwrap();
    let mut claims = Claims::new(&user, &session, "member");
    claims.id = rb_kernel_core::ids::new_string();
    claims.issued_at = Some(chrono::Utc::now());
    let token = jwt
        .issue(claims, chrono::TimeDelta::minutes(10))
        .unwrap()
        .value;
    let call = |port: u16, m: &str, path: &str, t: Option<&str>| {
        let (status, body) = send(port, m, path, t);
        (
            status,
            serde_json::from_str::<serde_json::Value>(&body).unwrap_or_default(),
        )
    };
    for path in [
        "/v1/notification-preferences",
        "/v1/marketing-email-consent",
        "/v1/push-tokens",
    ] {
        let (a, b) = (
            call(go, "GET", path, Some(&token)),
            call(rs, "GET", path, Some(&token)),
        );
        assert_eq!(a.0, 200, "{path}: go {a:?}");
        let mut diffs = Vec::new();
        json_diff("", &a.1, &b.1, &mut diffs);
        assert!(a.0 == b.0 && diffs.is_empty(), "{path}: {diffs:?}");
    }
    let missing = rb_kernel_core::ids::new_string();
    for (m, path, t) in [
        ("GET", "/v1/notification-preferences".to_owned(), None),
        ("GET", "/v1/push-tokens".to_owned(), Some("not-a-jwt")),
        ("POST", "/v1/files/uploads".to_owned(), None),
        ("POST", "/v1/support-requests".to_owned(), None),
        (
            "POST",
            format!("/v1/files/{missing}/confirm"),
            Some(token.as_str()),
        ),
        (
            "GET",
            "/v1/admin/support-requests".to_owned(),
            Some(token.as_str()),
        ),
        (
            "GET",
            "/v1/admin/campaigns".to_owned(),
            Some(token.as_str()),
        ),
    ] {
        let (a, b) = (call(go, m, &path, t), call(rs, m, &path, t));
        assert_eq!(
            (a.0, &a.1["code"]),
            (b.0, &b.1["code"]),
            "{m} {path}: go {a:?} rust {b:?}"
        );
    }
}
