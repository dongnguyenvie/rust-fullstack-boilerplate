//! `adminBanEntries`: `GET /v1/admin/moderation/ban-entries` (MOD-21).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::PageInput;
use rb_kernel_core::enums::PermissionKey;
use rb_kernel_http::{
    AdminAuth, HttpResult, Json, PageInfoBody, Query, ValidationFailed, validate_in,
};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use super::schemas::BanEntryBody;
use crate::app::UseCases;

// The query of `adminBanEntries`.
#[derive(Debug, Deserialize, IntoParams, Validate)]
#[into_params(parameter_in = Query)]
pub struct AdminBanEntriesQuery {
    /// Page size
    #[serde(default = "default_first")]
    #[param(minimum = 1, maximum = 100, default = 20)]
    #[validate(range(min = 1, max = 100))]
    first: i64,
    /// endCursor of the previous page
    #[serde(default)]
    after: Option<String>,
}

fn default_first() -> i64 {
    20
}

// The response of `adminBanEntries`: a page (ENG-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = PageBanEntry)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageBanEntryBody {
    #[schema(nullable = true)]
    data: Vec<BanEntryBody>,
    page_info: PageInfoBody,
}

#[utoipa::path(
    get,
    path = "/admin/moderation/ban-entries",
    operation_id = "adminBanEntries",
    tag = "admin-moderation",
    summary = "The ban list: hash prefixes only, newest first (MOD-21)",
    security(("adminBearer" = [])),
    params(AdminBanEntriesQuery),
    responses((status = 200, description = "OK", body = PageBanEntryBody), ValidationFailed)
)]
pub(super) async fn admin_ban_entries(
    State(cases): State<Arc<UseCases>>,
    AdminAuth(admin): AdminAuth,
    Query(q): Query<AdminBanEntriesQuery>,
) -> HttpResult<Json<PageBanEntryBody>> {
    cases.require(&admin, PermissionKey::BanListRead)?;
    validate_in("query", &q)?;
    let page = cases
        .admin_ban_entries(PageInput {
            first: q.first,
            after: q.after,
        })
        .await?;
    Ok(Json(PageBanEntryBody {
        data: page.data.into_iter().map(Into::into).collect(),
        page_info: page.page_info.into(),
    }))
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, json};

    use crate::app::testing::{Harness, new_id};
    use crate::http::testcall::{admin, on, staff};

    const NOTE: &str = "a long enough note";

    fn code(v: &Value) -> Option<&str> {
        v["code"].as_str()
    }

    #[tokio::test]
    async fn admin_ban_entries_http() {
        let Some(h) = Harness::with_db() else { return };
        let (adm, _) = admin(&h, "admin", "admin@example.test");
        let (moderator, _) = admin(&h, "moderator", "mod@example.test");
        let value = format!("list.{}@example.test", new_id());
        let (st, added) = on(
            &h,
            "POST",
            "/v1/admin/moderation/ban-entries",
            Some(&adm),
            Some(json!({ "kind": "EMAIL", "value": value, "reason": "SPAM", "note": NOTE })),
        )
        .await;
        assert_eq!(st, 200, "{added}");
        let id = added["entry"]["id"].as_str().unwrap().to_owned();

        let (st, _) = on(&h, "GET", "/v1/admin/moderation/ban-entries", None, None).await;
        assert_eq!(st, 401);
        let (st, v) = on(
            &h,
            "GET",
            "/v1/admin/moderation/ban-entries",
            Some(&staff("nobody")),
            None,
        )
        .await;
        assert_eq!((st, code(&v)), (403, Some("PERMISSION_REQUIRED")));
        // A moderator reads the list: hash prefixes only, never the value.
        let mut after = None::<String>;
        let mut found = None;
        for _ in 0..200 {
            let q = match &after {
                Some(a) => format!("?first=100&after={a}"),
                None => "?first=100".to_owned(),
            };
            let (st, v) = on(
                &h,
                "GET",
                &format!("/v1/admin/moderation/ban-entries{q}"),
                Some(&moderator),
                None,
            )
            .await;
            assert_eq!(st, 200, "{v}");
            found = found.or_else(|| {
                v["data"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .find(|e| e["id"] == id)
                    .cloned()
            });
            if found.is_some() || v["pageInfo"]["hasNextPage"] != true {
                break;
            }
            after = v["pageInfo"]["endCursor"].as_str().map(str::to_owned);
        }
        let e = found.expect("the new entry is listed");
        assert_eq!(e["kind"], "EMAIL");
        assert!(e["hashPrefix"].is_string() && !e.to_string().contains(&value));

        for q in ["?first=0", "?first=101", "?first=x"] {
            let (st, v) = on(
                &h,
                "GET",
                &format!("/v1/admin/moderation/ban-entries{q}"),
                Some(&moderator),
                None,
            )
            .await;
            assert_eq!((st, code(&v)), (422, Some("VALIDATION_FAILED")), "{q}");
        }
        let (st, v) = on(
            &h,
            "GET",
            "/v1/admin/moderation/ban-entries?after=%25%25%25",
            Some(&moderator),
            None,
        )
        .await;
        assert_eq!((st, code(&v)), (400, Some("INVALID_CURSOR")));
    }
}
