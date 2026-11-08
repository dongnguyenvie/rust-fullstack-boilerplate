//! `submitBanAppeal`: `POST /v1/moderation/appeals` (MOD-82), no session: the token of a refused
//! sign-in identifies the sanction.

use std::sync::Arc;

use axum::extract::State;
use chrono::{DateTime, Utc};
use rb_kernel_http::{HttpResult, Json, RequestContext};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use super::schemas::{AppealStatusChoice, SanctionKind, invalid};
use crate::app::{SubmittedAppeal, UseCases};

// The locale of the outcome mail.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum AppealLocaleChoice {
    #[serde(rename = "en")]
    En,
    #[serde(rename = "vi")]
    Vi,
}

// The body of `submitBanAppeal`.
#[derive(Debug, Deserialize, ToSchema)]
#[schema(as = SubmitBanAppealInputBody)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SubmitBanAppealInputBody {
    /// The token of the refused sign-in
    #[schema(min_length = 1, max_length = 200)]
    appeal_token: String,
    /// 20 to 2000 characters
    message: String,
    #[serde(default)]
    #[schema(inline, nullable = false)]
    locale: Option<AppealLocaleChoice>,
}

// The receipt.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = SubmittedAppeal)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SubmittedAppealItemBody {
    id: String,
    #[schema(inline)]
    status: AppealStatusChoice,
    #[schema(inline)]
    sanction_type: SanctionKind,
    created_at: DateTime<Utc>,
}

// The body of the answer of `submitBanAppeal`.
#[derive(Debug, Serialize, ToSchema)]
#[schema(as = SubmittedAppealOutput)]
#[serde(deny_unknown_fields)]
pub struct SubmittedAppealOutputBody {
    appeal: SubmittedAppealItemBody,
}

impl From<SubmittedAppeal> for SubmittedAppealOutputBody {
    fn from(a: SubmittedAppeal) -> Self {
        Self {
            appeal: SubmittedAppealItemBody {
                id: a.id,
                status: AppealStatusChoice::of(&a.status),
                sanction_type: SanctionKind::of(&a.sanction_type),
                created_at: a.created_at,
            },
        }
    }
}

#[utoipa::path(
    post,
    path = "/moderation/appeals",
    operation_id = "submitBanAppeal",
    tag = "moderation",
    summary = "Appeal a refused sign-in with its token, no session (MOD-82)",
    request_body = SubmitBanAppealInputBody,
    responses((status = 200, description = "OK", body = SubmittedAppealOutputBody))
)]
pub(super) async fn submit_ban_appeal(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<SubmitBanAppealInputBody>,
) -> HttpResult<Json<SubmittedAppealOutputBody>> {
    let len = body.appeal_token.chars().count();
    if !(1..=200).contains(&len) {
        return Err(invalid("body.appealToken", "expected length between 1 and 200").into());
    }
    let locale = body.locale.map(|l| match l {
        AppealLocaleChoice::En => "en",
        AppealLocaleChoice::Vi => "vi",
    });
    let appeal = cases
        .submit_ban_appeal(&ctx.client.ip, &body.appeal_token, &body.message, locale)
        .await?;
    Ok(Json(appeal.into()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: http: POST /v1/moderation/appeals answers its contract and the problem codes"]
    fn submit_ban_appeal_http() {}
}
