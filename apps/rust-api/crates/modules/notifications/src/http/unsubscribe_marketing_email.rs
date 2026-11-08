//! `unsubscribeMarketingEmail`: `POST /v1/marketing-email-unsubscriptions`, public: the signed
//! token is the authority (MKT-16), rate limited per client address (30 per hour).

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderValue, header};
use axum::response::{IntoResponse, Response};
use rb_kernel_core::enums::MarketingConsentSource;
use rb_kernel_core::{AppError, FieldError};
use rb_kernel_http::{HttpError, Json, OkAckOutputBody, RequestContext};
use serde::Deserialize;
use utoipa::ToSchema;

use crate::app::{Meta, TOKEN_MAX, UseCases};

#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UnsubscribeMarketingEmailInputBody {
    /// The token of the unsubscribe link
    #[schema(min_length = 1, max_length = 200)]
    token: String,
}

#[utoipa::path(
    post,
    path = "/marketing-email-unsubscriptions",
    operation_id = "unsubscribeMarketingEmail",
    tag = "notifications",
    summary = "Unsubscribe with the signed link token (public)",
    request_body = UnsubscribeMarketingEmailInputBody,
    responses((status = 200, description = "OK", body = OkAckOutputBody))
)]
pub(super) async fn unsubscribe_marketing_email(
    State(cases): State<Arc<UseCases>>,
    ctx: RequestContext,
    Json(body): Json<UnsubscribeMarketingEmailInputBody>,
) -> Response {
    if let Some(wait) = cases.unsubscribe_retry_after(&ctx.client.ip).await {
        let mut res = HttpError(AppError::rate_limited()).into_response();
        let secs = wait.as_secs_f64().ceil() as u64;
        res.headers_mut()
            .insert(header::RETRY_AFTER, HeaderValue::from(secs));
        return res;
    }
    let n = body.token.chars().count();
    if !(1..=TOKEN_MAX).contains(&n) {
        let msg = if n < 1 {
            "expected length >= 1".to_owned()
        } else {
            format!("expected length <= {TOKEN_MAX}")
        };
        return HttpError(AppError::validation([FieldError::new("body.token", msg)]))
            .into_response();
    }
    let meta = Meta {
        ip: ctx.client.ip,
        user_agent: ctx.client.user_agent,
    };
    match cases
        .unsubscribe(&body.token, MarketingConsentSource::UnsubscribeLink, &meta)
        .await
    {
        Ok(()) => Json(OkAckOutputBody::new(true)).into_response(),
        Err(e) => HttpError(e).into_response(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): http: POST /v1/marketing-email-unsubscriptions opts the token's member out without a session, 400 INVALID_UNSUBSCRIBE_TOKEN on a bad token, 422 on an empty or over-200 token, 429 with Retry-After after 30 calls an hour from one address"]
    fn unsubscribe_marketing_email_http() {}
}
