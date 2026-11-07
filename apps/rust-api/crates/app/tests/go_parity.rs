//! Go vs Rust: `appStatus`, `legalDocumentVersions` and `legalDocument` answer the same on the same
//! data (RB-1.30). Needs both APIs running against one migrated, seeded database, so it is skipped
//! unless `GO_API_PORT` and `RUST_API_PORT` are set. Start the Go API with `TZ=UTC` (it prints
//! timestamps in the server's zone; the instant is the same, the text is not).

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::Duration;

fn get(port: u16, path: &str) -> (u16, String) {
    let mut s = TcpStream::connect(("127.0.0.1", port)).expect("connect");
    s.set_read_timeout(Some(Duration::from_secs(10)))
        .expect("timeout");
    write!(
        s,
        "GET {path} HTTP/1.1\r\nhost: localhost\r\nconnection: close\r\n\r\n"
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
