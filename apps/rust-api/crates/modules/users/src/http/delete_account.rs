//! `deleteAccount`: `POST /v1/me/deletion`, open before consent (ACC-60, ACC-27).

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_http::{HttpResult, Json, MemberAuth, Valid, ValidationFailed};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use crate::app::{AccountDeletion, UseCases};
use crate::domain::DELETION_REASON_MAX;

// The optional reason of the deletion.
#[derive(Debug, Deserialize, ToSchema, Validate)]
#[serde(deny_unknown_fields)]
pub struct DeleteAccountInput {
    #[schema(max_length = 500, nullable = false)]
    #[validate(length(max = 500))]
    reason: Option<String>,
}

// The rule and the schema above spell the domain's bound (`validator` takes a `u64` literal).
const _: () = assert!(DELETION_REASON_MAX == 500);

// When the account was deleted and when the purge removes it (ACC-61).
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = AccountDeletion)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AccountDeletionBody {
    deleted_at: DateTime<Utc>,
    purge_at: DateTime<Utc>,
}

// Says when the purge removes the data (ACC-61).
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct DeleteAccountOutputBody {
    deletion: AccountDeletionBody,
}

impl From<AccountDeletion> for DeleteAccountOutputBody {
    fn from(d: AccountDeletion) -> Self {
        Self {
            deletion: AccountDeletionBody {
                deleted_at: d.deleted_at,
                purge_at: d.purge_at,
            },
        }
    }
}

#[utoipa::path(
    post,
    path = "/me/deletion",
    operation_id = "deleteAccount",
    tag = "users",
    summary = "Delete my account",
    security(("memberBearer" = [])),
    request_body = DeleteAccountInput,
    responses((status = 200, description = "OK", body = DeleteAccountOutputBody), ValidationFailed)
)]
pub(super) async fn delete_account(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(member): MemberAuth,
    Valid(Json(body)): Valid<Json<DeleteAccountInput>>,
) -> HttpResult<Json<DeleteAccountOutputBody>> {
    let out = cases
        .delete_account(&member.user_id, body.reason.as_deref())
        .await?;
    Ok(Json(out.into()))
}
