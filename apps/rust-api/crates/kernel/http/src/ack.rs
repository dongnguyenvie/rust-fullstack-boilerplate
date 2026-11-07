//! The plain `{ ok }` acknowledgement several modules answer (Go `OkOutput`): one schema, so the
//! contract names it once.

use serde::Serialize;
use utoipa::ToSchema;

// A plain acknowledgement.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct OkOutputBody {
    ok: bool,
}

impl OkOutputBody {
    pub fn new(ok: bool) -> Self {
        Self { ok }
    }
}
