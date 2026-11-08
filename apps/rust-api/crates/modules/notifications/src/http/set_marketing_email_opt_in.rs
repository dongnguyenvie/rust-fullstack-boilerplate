//! `setMarketingEmailOptIn`: `PUT /v1/marketing-email-consent` (MKT-2, MKT-3).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_core::enums::MarketingConsentSource;
use rb_kernel_http::{HttpResult, Json, MemberAuth, RequestContext};
use serde::Deserialize;
use utoipa::ToSchema;

use super::marketing_email_consent::MarketingEmailConsentOutputBody;
use crate::app::{Meta, UseCases};

/// Where the member made the choice.
#[derive(Debug, Clone, Copy, Deserialize, ToSchema)]
pub enum MarketingConsentSourceInput {
    #[serde(rename = "SETTINGS")]
    Settings,
    #[serde(rename = "ONBOARDING")]
    Onboarding,
}

impl From<MarketingConsentSourceInput> for MarketingConsentSource {
    fn from(s: MarketingConsentSourceInput) -> Self {
        match s {
            MarketingConsentSourceInput::Settings => Self::Settings,
            MarketingConsentSourceInput::Onboarding => Self::Onboarding,
        }
    }
}

#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SetMarketingEmailOptInInputBody {
    opt_in: bool,
    #[schema(inline)]
    source: MarketingConsentSourceInput,
}

#[utoipa::path(
    put,
    path = "/marketing-email-consent",
    operation_id = "setMarketingEmailOptIn",
    tag = "notifications",
    summary = "Opt in or out of marketing email",
    request_body = SetMarketingEmailOptInInputBody,
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = MarketingEmailConsentOutputBody))
)]
pub(super) async fn set_marketing_email_opt_in(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
    ctx: RequestContext,
    Json(body): Json<SetMarketingEmailOptInInputBody>,
) -> HttpResult<Json<MarketingEmailConsentOutputBody>> {
    let meta = Meta {
        ip: ctx.client.ip,
        user_agent: ctx.client.user_agent,
    };
    let c = cases
        .set_marketing_consent(&m.user_id, body.opt_in, body.source.into(), &meta)
        .await?;
    Ok(Json(c.into()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): http: PUT /v1/marketing-email-consent opts in and out with the consent returned, a repeat adds no history, 422 on a source outside SETTINGS / ONBOARDING, 401 without a session"]
    fn set_marketing_email_opt_in_http() {}
}
