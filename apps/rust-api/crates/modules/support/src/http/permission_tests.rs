//! Permission comes before validation: a staff member without the permission is answered 403,
//! whatever the input; one with it gets the 422. The real router, no database.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use axum::Router;
use rb_kernel_core::ids;
use rb_kernel_http::{AdminPrincipal, AdminValidator, GuardState, ValidateFuture};
use rb_kernel_testkit::TestClient;
use serde_json::{Value, json};

use crate::app::testing::Harness;

/// The staff account of a token is its role: `Bearer admin`, `Bearer nobody`.
struct RoleToken;

impl AdminValidator for RoleToken {
    fn validate_admin_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, AdminPrincipal> {
        Box::pin(async move {
            Ok(AdminPrincipal {
                admin_id: rb_kernel_core::ids::new_string(),
                session_id: rb_kernel_core::ids::new_string(),
                role: token.to_owned(),
            })
        })
    }
}

/// Every operation refuses `nobody` with 403 and, so the input really is invalid, answers `admin`
/// with 422 at `location`.
async fn assert_permission_first(app: Router, cases: &[(&str, String, Option<Value>, &str)]) {
    let client = TestClient::new(app);
    for (method, uri, body, location) in cases {
        for role in ["nobody", "admin"] {
            let mut req = client.request(method.parse().unwrap(), uri).bearer(role);
            if let Some(body) = body {
                req = req.json(body);
            }
            let res = req.send().await;
            if role == "nobody" {
                res.assert_problem(403, "PERMISSION_REQUIRED");
            } else {
                res.assert_problem(422, "VALIDATION_FAILED")
                    .assert_json("errors.0.location", *location);
            }
        }
    }
}

#[tokio::test]
async fn permission_is_checked_before_validation() {
    let h = Harness::new();
    h.cases.guards().bind_admin(Arc::new(RoleToken)).unwrap();
    let (app, _) = super::router(h.cases.clone()).split_for_parts();
    let id = ids::new_string();
    assert_permission_first(
        app,
        &[
            (
                "GET",
                "/admin/support-requests?first=0".to_owned(),
                None,
                "query.first",
            ),
            (
                "POST",
                format!("/admin/support-requests/{id}/close"),
                Some(json!({ "note": "n".repeat(2001) })),
                "body.note",
            ),
        ],
    )
    .await;
}
