use chrono::{DateTime, Utc};
use rb_kernel_core::paging::{self, Page, PageInput};
use rb_kernel_core::{AppError, codes, ids};

use super::{DirectoryCursor, DirectoryQuery, UseCases};
use crate::domain::User;

/// One member of the directory (ACC-192).
#[derive(Debug, Clone, PartialEq)]
pub struct MemberRow {
    pub id: String,
    pub name: String,
    pub photo_url: Option<String>,
    /// The keyset, not shown.
    pub created_at: DateTime<Utc>,
}

impl UseCases {
    /// ACC-190: the ACTIVE members the viewer may meet, newest first; a member in a block with the
    /// viewer, either way, is not listed. A malformed cursor is `INVALID_CURSOR`.
    pub async fn members(
        &self,
        viewer_id: &str,
        query: &str,
        page: PageInput,
    ) -> Result<Page<MemberRow>, AppError> {
        let after = match page.after() {
            None => None,
            Some(raw) => {
                let c: DirectoryCursor = paging::decode(raw)?;
                match c.at {
                    Some(at) if ids::valid(&c.id) => Some((at, c.id)),
                    _ => return Err(AppError::bad_request(codes::INVALID_CURSOR, "")),
                }
            }
        };
        let exclude = self.consumers.blocks.blocked_ids(viewer_id).await?;
        let rows = self
            .repo
            .list_directory(
                self.db.conn(),
                &DirectoryQuery {
                    viewer_id: viewer_id.to_owned(),
                    exclude,
                    query: query.trim().to_owned(),
                    after,
                    limit: i64::try_from(page.fetch_limit()).unwrap_or(i64::MAX),
                },
            )
            .await?;
        let page = paging::build(rows, &page, |m: &User| DirectoryCursor {
            at: Some(m.created_at),
            id: m.id.clone(),
        })?;
        Ok(Page {
            data: self.directory_rows(page.data).await,
            page_info: page.page_info,
        })
    }

    /// Adds the first photo of every member in one batch; a photo that cannot be read leaves the
    /// member without one.
    pub(super) async fn directory_rows(&self, members: Vec<User>) -> Vec<MemberRow> {
        let ids: Vec<String> = members.iter().map(|m| m.id.clone()).collect();
        let photos = match self.consumers.photos.first_photo_urls(&ids).await {
            Ok(p) => p,
            Err(err) => {
                tracing_warn(&err);
                Default::default()
            }
        };
        members
            .into_iter()
            .map(|m| MemberRow {
                photo_url: photos.get(&m.id).cloned(),
                name: m.first_name.unwrap_or_default(),
                id: m.id,
                created_at: m.created_at,
            })
            .collect()
    }
}

fn tracing_warn(err: &AppError) {
    eprintln!("users: directory photos: {err}");
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: members pages newest first, refuses a malformed cursor, drops blocked members"]
    fn members_rules() {}

    #[test]
    #[ignore = "test ticket: repo: list_directory filters ACTIVE, viewer, exclude, name contains, keyset after"]
    fn list_directory_filters() {}
}
