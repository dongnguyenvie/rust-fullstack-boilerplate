use rb_kernel_core::{AppError, PageInfo, PageInput, paging};
use serde::{Deserialize, Serialize};

use super::{Row, UseCases};
use crate::domain::{GROUP_REST, GROUP_SAFETY, ListFilter, Request};

/// What `adminSupportRequests` takes.
#[derive(Debug, Clone, Default)]
pub struct RequestsPageInput {
    pub filter: ListFilter,
    pub page: PageInput,
}

/// A page of the admin queue.
#[derive(Debug, Clone)]
pub struct RequestsPage {
    pub rows: Vec<Row>,
    pub page_info: PageInfo,
    pub total_count: i64,
}

/// The cursor is the group and the id (UUID v7 ids are time-ordered).
#[derive(Debug, Serialize, Deserialize)]
struct Cursor {
    g: i32,
    id: String,
}

impl UseCases {
    /// The admin queue: SAFETY first, then oldest first, so the longest-waiting request of each
    /// group is on top (APP-20).
    pub async fn admin_support_requests(
        &self,
        input: RequestsPageInput,
    ) -> Result<RequestsPage, AppError> {
        let size = i64::try_from(input.page.fetch_limit()).unwrap_or(i64::MAX);
        let after: Option<Cursor> = match input.page.after() {
            Some(c) => {
                let c: Cursor = paging::decode(c)?;
                if c.g != GROUP_SAFETY && c.g != GROUP_REST {
                    return Err(AppError::bad_request(
                        rb_kernel_core::codes::INVALID_CURSOR,
                        "",
                    ));
                }
                Some(c)
            }
            None => None,
        };
        let conn = || self.db.conn();
        let mut rows: Vec<(i32, Request)> = Vec::new();
        if after.as_ref().is_none_or(|a| a.g == GROUP_SAFETY) {
            let after_id = after.as_ref().map(|a| a.id.as_str());
            for r in self
                .repo
                .list_group(conn(), input.filter, GROUP_SAFETY, after_id, size)
                .await?
            {
                rows.push((GROUP_SAFETY, r));
            }
        }
        let have = i64::try_from(rows.len()).unwrap_or(i64::MAX);
        if have < size {
            let after_id = after
                .as_ref()
                .filter(|a| a.g == GROUP_REST)
                .map(|a| a.id.as_str());
            for r in self
                .repo
                .list_group(conn(), input.filter, GROUP_REST, after_id, size - have)
                .await?
            {
                rows.push((GROUP_REST, r));
            }
        }
        let total_count = self.repo.count(conn(), input.filter).await?;
        let page = paging::build(rows, &input.page, |(g, r)| Cursor {
            g: *g,
            id: r.id.clone(),
        })?;
        let reqs = page.data.into_iter().map(|(_, r)| r).collect();
        Ok(RequestsPage {
            rows: self.rows_of(reqs).await,
            page_info: page.page_info,
            total_count,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: adminSupportRequests lists SAFETY first then the rest oldest first, cursor spans the groups, bad cursor is INVALID_CURSOR"]
    fn admin_support_requests_rules() {}
}
