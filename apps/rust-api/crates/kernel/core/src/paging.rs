//! Cursor (keyset) pages of every list (ENG-61): `first` + `after` in, `{ data, pageInfo }` out.
//! Fetch `size + 1` rows ([`PageInput::fetch_limit`]) and hand them to [`build`]; the extra row
//! only sets `hasNextPage`.

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

use crate::codes;
use crate::error::AppError;

/// Page size when `first` is absent or not positive.
pub const DEFAULT_FIRST: usize = 20;
/// Largest page size; a bigger `first` is clamped.
pub const MAX_FIRST: usize = 100;

/// Query parameters of a paged operation.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct PageInput {
    /// Page size (1..=100, default 20).
    #[serde(default)]
    pub first: i64,
    /// `endCursor` of the previous page.
    #[serde(default)]
    pub after: Option<String>,
}

impl PageInput {
    /// `first` within its limits.
    pub fn size(&self) -> usize {
        match usize::try_from(self.first) {
            Ok(0) | Err(_) => DEFAULT_FIRST,
            Ok(n) => n.min(MAX_FIRST),
        }
    }

    /// The row limit to query with: `size + 1`.
    pub fn fetch_limit(&self) -> usize {
        self.size() + 1
    }

    /// The `after` cursor when present and not empty.
    pub fn after(&self) -> Option<&str> {
        self.after.as_deref().filter(|a| !a.is_empty())
    }
}

/// The cursor state of a page.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageInfo {
    /// Whether more rows follow.
    pub has_next_page: bool,
    /// Whether the page was requested with an `after` cursor.
    pub has_previous_page: bool,
    /// Cursor of the first row, `null` on an empty page.
    pub start_cursor: Option<String>,
    /// Cursor of the last row, `null` on an empty page.
    pub end_cursor: Option<String>,
}

/// The body of a paged operation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Page<T> {
    /// The rows.
    pub data: Vec<T>,
    /// The cursor state.
    pub page_info: PageInfo,
}

/// Turns a keyset payload into an opaque cursor (base64url JSON). Clients never parse it.
pub fn encode<C: Serialize>(payload: &C) -> Result<String, AppError> {
    let raw = serde_json::to_vec(payload).map_err(AppError::internal)?;
    Ok(URL_SAFE_NO_PAD.encode(raw))
}

/// Reads a cursor, or refuses with 400 `INVALID_CURSOR`.
pub fn decode<C: DeserializeOwned>(cursor: &str) -> Result<C, AppError> {
    URL_SAFE_NO_PAD
        .decode(cursor)
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .ok_or_else(|| AppError::bad_request(codes::INVALID_CURSOR, ""))
}

/// Makes a page from rows fetched with limit `size + 1`: the extra row, if any, is dropped and
/// sets `hasNextPage`. `cursor_of` gives the keyset payload of a row.
pub fn build<T, C: Serialize>(
    mut rows: Vec<T>,
    input: &PageInput,
    cursor_of: impl Fn(&T) -> C,
) -> Result<Page<T>, AppError> {
    let size = input.size();
    let has_next_page = rows.len() > size;
    rows.truncate(size);
    let (start_cursor, end_cursor) = match (rows.first(), rows.last()) {
        (Some(first), Some(last)) => (
            Some(encode(&cursor_of(first))?),
            Some(encode(&cursor_of(last))?),
        ),
        _ => (None, None),
    };
    Ok(Page {
        data: rows,
        page_info: PageInfo {
            has_next_page,
            has_previous_page: input.after().is_some(),
            start_cursor,
            end_cursor,
        },
    })
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: size defaults to 20, clamps to 100, fetch_limit is size + 1"]
    fn page_size_bounds() {}

    #[test]
    #[ignore = "test ticket: build drops the extra row, sets hasNextPage and the cursors, empty page has null cursors"]
    fn build_page() {}

    #[test]
    #[ignore = "test ticket: decode refuses bad base64 or JSON with 400 INVALID_CURSOR and round-trips encode"]
    fn cursor_round_trip() {}
}
