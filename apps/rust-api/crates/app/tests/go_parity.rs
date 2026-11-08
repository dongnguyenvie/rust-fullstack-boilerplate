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
    let body = raw
        .split_once("\r\n\r\n")
        .map(|(_, b)| b.to_owned())
        .unwrap_or_default();
    (status, body)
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
        assert_eq!(a, b, "{path}");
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
