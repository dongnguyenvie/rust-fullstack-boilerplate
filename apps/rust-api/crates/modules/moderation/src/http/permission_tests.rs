//! A staff operation checks the permission before the rules of its input (ENG-604): staff without
//! it get 403 whatever they sent, staff with it get the 422. No database: both answers come first.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use serde_json::{Value, json};

use crate::app::testing::Harness;
use crate::http::testcall::{on, staff};

/// Every staff operation with rules and a permission, each with an input that breaks one.
fn invalid_requests() -> Vec<(&'static str, String, Option<Value>)> {
    let id = rb_kernel_core::ids::new_string();
    let long = "n".repeat(2001);
    let base = "/v1/admin/moderation";
    let get = |path: &str| ("GET", format!("{base}{path}"), None);
    let post = |path: String, body: Value| ("POST", format!("{base}{path}"), Some(body));
    let sanction = json!({ "type": "BAN", "reason": "SPAM", "note": long });
    vec![
        get("/appeals?first=0"),
        get("/ban-entries?first=0"),
        get("/flags?first=0"),
        get("/reports?first=0"),
        get("/reports/nope"),
        get("/users/nope/actions"),
        post("/flags/nope/dismiss".into(), json!({})),
        post(
            "/ban-entries".into(),
            json!({ "kind": "EMAIL", "value": "", "reason": "SPAM", "note": "n" }),
        ),
        post(format!("/ban-entries/{id}/remove"), json!({ "note": long })),
        post(
            format!("/appeals/{id}/decide"),
            json!({ "decision": "UPHOLD", "note": long }),
        ),
        post("/claims".into(), json!({ "type": "REPORT", "id": "nope" })),
        post(format!("/users/{id}/actions"), sanction),
        post(
            format!("/reports/{id}/resolve"),
            json!({ "decision": "DISMISS", "note": long }),
        ),
    ]
}

#[tokio::test]
async fn without_the_permission_invalid_input_is_403() {
    let h = Harness::new();
    for (method, path, body) in invalid_requests() {
        let (st, v) = on(&h, method, &path, Some(&staff("nobody")), body).await;
        assert_eq!(
            (st, v["code"].as_str()),
            (403, Some("PERMISSION_REQUIRED")),
            "{method} {path}: {v}"
        );
    }
}

#[tokio::test]
async fn with_the_permission_invalid_input_is_422() {
    let h = Harness::new();
    for (method, path, body) in invalid_requests() {
        let (st, v) = on(&h, method, &path, Some(&staff("admin")), body).await;
        assert_eq!(
            (st, v["code"].as_str()),
            (422, Some("VALIDATION_FAILED")),
            "{method} {path}: {v}"
        );
    }
}

/// The permissions that depend on the body: a moderator may not ban or restore.
#[tokio::test]
async fn permission_of_the_body_comes_before_its_rules() {
    let h = Harness::new();
    let id = rb_kernel_core::ids::new_string();
    let long = "n".repeat(2001);
    let long_reason = "r".repeat(65);
    for (path, body) in [
        (
            format!("/v1/admin/moderation/users/{id}/actions"),
            json!({ "type": "BAN", "reason": long_reason, "note": long }),
        ),
        (
            format!("/v1/admin/moderation/appeals/{id}/decide"),
            json!({ "decision": "OVERTURN", "note": long }),
        ),
        (
            format!("/v1/admin/moderation/reports/{id}/resolve"),
            json!({
                "decision": "ACTION", "note": long,
                "action": { "type": "BAN", "reason": long_reason },
            }),
        ),
    ] {
        let (st, v) = on(&h, "POST", &path, Some(&staff("moderator")), Some(body)).await;
        assert_eq!(
            (st, v["code"].as_str()),
            (403, Some("PERMISSION_REQUIRED")),
            "{path}: {v}"
        );
    }
}

#[tokio::test]
async fn resolve_report_judges_the_action_of_an_action_decision_only() {
    let h = Harness::new();
    let report = h.report(&h.user(), &h.user(), "OPEN", 5);
    let path = format!("/v1/admin/moderation/reports/{}/resolve", report.id);
    let action = json!({ "type": "BAN", "reason": "r".repeat(65) });

    let body = json!({ "decision": "ACTION", "note": "n".repeat(2001), "action": action });
    let (st, v) = on(&h, "POST", &path, Some(&staff("admin")), Some(body)).await;
    assert_eq!(st, 422, "{v}");
    assert_eq!(
        v["errors"],
        json!([
            { "code": "LENGTH", "location": "body.action.reason", "message": "expected length <= 64" },
            { "code": "LENGTH", "location": "body.note", "message": "expected length <= 2000" },
        ])
    );

    // A DISMISS ignores `action`: neither its rules nor its permission apply, so the request
    // reaches the use case (which refuses the short note).
    let body = json!({ "decision": "DISMISS", "note": "short", "action": action });
    let (st, v) = on(&h, "POST", &path, Some(&staff("moderator")), Some(body)).await;
    assert_eq!(
        (st, v["code"].as_str()),
        (400, Some("NOTE_REQUIRED")),
        "{v}"
    );
}
