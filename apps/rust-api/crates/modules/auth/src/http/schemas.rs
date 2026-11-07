//! Shapes shared by several operations, the consent extractor and the client of a request.

use std::sync::Arc;

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use chrono::{DateTime, Utc};
use rb_kernel_core::{AppError, FieldError};
use rb_kernel_http::{HttpError, MemberAuth, RequestContext};
use rb_mod_auth_port as port;
use serde::Serialize;
use utoipa::ToSchema;

use crate::app::UseCases;
use crate::domain::clip_user_agent;

/// The signed-in member who also holds the current consent: `MemberAuth`, then the consent guard,
/// in Go's order (ACC-27).
pub struct ConsentedMember {
    pub user_id: String,
    pub session_id: String,
}

impl FromRequestParts<Arc<UseCases>> for ConsentedMember {
    type Rejection = HttpError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &Arc<UseCases>,
    ) -> Result<Self, Self::Rejection> {
        let MemberAuth(m) = MemberAuth::from_request_parts(parts, state).await?;
        state.require_consent(&m.user_id).await?;
        Ok(Self {
            user_id: m.user_id,
            session_id: m.session_id,
        })
    }
}

/// The client of the request as sessions and consent rows store it (Go `ClientMeta`): the user
/// agent clipped to 300 bytes, `unknown` for a missing address.
pub fn client_meta(ctx: &RequestContext) -> port::ClientMeta {
    let ip = if ctx.client.ip.is_empty() {
        "unknown".to_owned()
    } else {
        ctx.client.ip.clone()
    };
    port::ClientMeta {
        ip,
        user_agent: clip_user_agent(&ctx.client.user_agent),
    }
}

/// A 422 for one refused field, as huma answers.
pub fn invalid(location: &str, message: &str) -> AppError {
    AppError::validation([FieldError::new(location, message)])
}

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

// The member a session belongs to.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AuthUser {
    id: String,
    #[schema(required = true)]
    email: Option<String>,
    #[schema(required = true)]
    name: Option<String>,
    status: String,
}

// A new or refreshed session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AuthPayload {
    access_token: String,
    refresh_token: String,
    access_token_expires_at: DateTime<Utc>,
    user: AuthUser,
    is_new_user: bool,
    needs_consent: bool,
}

impl From<port::AuthPayload> for AuthPayload {
    fn from(p: port::AuthPayload) -> Self {
        Self {
            access_token: p.access_token,
            refresh_token: p.refresh_token,
            access_token_expires_at: p.access_token_expires_at,
            user: AuthUser {
                id: p.user.id,
                email: p.user.email,
                name: p.user.name,
                status: p.user.status,
            },
            is_new_user: p.is_new_user,
            needs_consent: p.needs_consent,
        }
    }
}

// The response of an operation that opens or refreshes a session.
#[derive(Debug, Serialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct SessionOutputBody {
    session: AuthPayload,
}

impl From<port::AuthPayload> for SessionOutputBody {
    fn from(p: port::AuthPayload) -> Self {
        Self { session: p.into() }
    }
}
