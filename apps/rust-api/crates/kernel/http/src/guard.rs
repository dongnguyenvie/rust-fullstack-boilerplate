//! Member and staff guards (ENG-584, ENG-585; Go `apps/api/middleware/auth.go`).
//!
//! [`Guards`] holds the two validators, bound late: `rb_app` builds one `Guards` into `Deps` before
//! any module, the auth module binds the [`MemberValidator`] and the admin module the
//! [`AdminValidator`] in their constructors, so the module order is free (as Go `NewGuards`,
//! `BindMember`, `BindAdmin`). A handler asks for the signed-in caller with the [`MemberAuth`] or
//! [`AdminAuth`] extractor, which reads `Authorization: Bearer <token>` and calls the bound
//! validator:
//!
//! - no header, or not the `bearer ` scheme (case-insensitive): 401 `UNAUTHENTICATED`
//!   (`missing bearer token`);
//! - no validator bound: 500 `INTERNAL` (Go `apperror.Internal(errNoValidator)`);
//! - the validator refuses: its [`AppError`] as is (`SESSION_REVOKED`, `ACCOUNT_BANNED`, ...).
//!
//! The router state gives the extractor the `Guards` through [`GuardState`]: a module implements it
//! on its own state (its use cases keep the `Arc<Guards>` of `Deps`). The realtime upgrade reads
//! its token from the subprotocol and stays in `rb_infra_realtime`.
//!
//! An operation declares its scheme exactly as Go lists it: `security(("memberBearer" = []))` or
//! `security(("adminBearer" = []))` in `#[utoipa::path]` (the names are
//! [`SCHEME_MEMBER`](crate::openapi::SCHEME_MEMBER) and [`SCHEME_ADMIN`](crate::openapi::SCHEME_ADMIN)).
//!
//! ```ignore
//! #[utoipa::path(get, path = "/me", tag = "users", security(("memberBearer" = [])), ...)]
//! async fn me(State(cases): State<Arc<UseCases>>, MemberAuth(me): MemberAuth) -> HttpResult<...> {
//!     cases.me(&me.user_id).await
//! }
//! ```

use std::fmt;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, OnceLock};

use axum::extract::FromRequestParts;
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;
use rb_kernel_core::AppError;

use crate::error::HttpError;

/// What a validator returns.
pub type ValidateFuture<'a, T> = Pin<Box<dyn Future<Output = Result<T, AppError>> + Send + 'a>>;

/// The signed-in member of a request (Go `reqctx.Member`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MemberPrincipal {
    pub user_id: String,
    pub session_id: String,
    /// The account status (`ACTIVE`, `PENDING_DELETION`, ...).
    pub status: String,
}

/// The signed-in staff account of a request (Go `reqctx.Admin`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminPrincipal {
    pub admin_id: String,
    pub session_id: String,
    /// The role name (`packages/core` RoleName).
    pub role: String,
}

/// Checks a member access token (implemented by the auth module, RB-3.3). A refusal is an
/// [`AppError`] the guard answers as is.
pub trait MemberValidator: Send + Sync {
    fn validate_member_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, MemberPrincipal>;
}

/// Checks an admin access token (implemented by the admin module, RB-4.1).
pub trait AdminValidator: Send + Sync {
    fn validate_admin_token<'a>(&'a self, token: &'a str) -> ValidateFuture<'a, AdminPrincipal>;
}

/// A second bind of the same validator: a boot error.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AlreadyBound(pub &'static str);

impl fmt::Display for AlreadyBound {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "guards: the {} validator is already bound", self.0)
    }
}

impl std::error::Error for AlreadyBound {}

/// The validators of the guards, each bound once after the modules are built. One instance in
/// `Deps`, no global.
#[derive(Default)]
pub struct Guards {
    member: OnceLock<Arc<dyn MemberValidator>>,
    admin: OnceLock<Arc<dyn AdminValidator>>,
}

impl fmt::Debug for Guards {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("Guards")
            .field("member", &self.member.get().is_some())
            .field("admin", &self.admin.get().is_some())
            .finish()
    }
}

impl Guards {
    /// Guards with no validator bound.
    pub fn new() -> Self {
        Self::default()
    }

    /// Binds the member validator; a second bind fails.
    pub fn bind_member(&self, v: Arc<dyn MemberValidator>) -> Result<(), AlreadyBound> {
        self.member.set(v).map_err(|_| AlreadyBound("member"))
    }

    /// Binds the admin validator; a second bind fails.
    pub fn bind_admin(&self, v: Arc<dyn AdminValidator>) -> Result<(), AlreadyBound> {
        self.admin.set(v).map_err(|_| AlreadyBound("admin"))
    }

    /// The member of `authorization` (the raw header), as Go `authMember`.
    pub async fn member(&self, authorization: Option<&str>) -> Result<MemberPrincipal, AppError> {
        let token = bearer(authorization).ok_or_else(missing)?;
        let v = self.member.get().ok_or_else(unbound)?;
        v.validate_member_token(token).await
    }

    /// The staff account of `authorization` (the raw header), as Go `authAdmin`.
    pub async fn admin(&self, authorization: Option<&str>) -> Result<AdminPrincipal, AppError> {
        let token = bearer(authorization).ok_or_else(missing)?;
        let v = self.admin.get().ok_or_else(unbound)?;
        v.validate_admin_token(token).await
    }
}

fn missing() -> AppError {
    AppError::unauthenticated("missing bearer token")
}

fn unbound() -> AppError {
    AppError::internal("middleware: no validator bound")
}

/// The token of an `Authorization` header: the `bearer ` scheme in any case, then the rest trimmed
/// (Go `bearer`: a header no longer than the prefix is refused).
fn bearer(header: Option<&str>) -> Option<&str> {
    const PREFIX: &str = "bearer ";
    let h = header?;
    if h.len() <= PREFIX.len() || !h.is_char_boundary(PREFIX.len()) {
        return None;
    }
    let (scheme, rest) = h.split_at(PREFIX.len());
    scheme.eq_ignore_ascii_case(PREFIX).then(|| rest.trim())
}

/// A router state that gives the guard extractors the [`Guards`] of `Deps`.
pub trait GuardState {
    fn guards(&self) -> &Guards;
}

impl GuardState for Guards {
    fn guards(&self) -> &Guards {
        self
    }
}

impl<T: GuardState + ?Sized> GuardState for Arc<T> {
    fn guards(&self) -> &Guards {
        (**self).guards()
    }
}

fn authorization(parts: &Parts) -> Option<&str> {
    parts
        .headers
        .get(AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
}

/// The signed-in member; refuses the request otherwise (Go `Guards.MemberAuth`).
#[derive(Debug, Clone)]
pub struct MemberAuth(pub MemberPrincipal);

impl<S> FromRequestParts<S> for MemberAuth
where
    S: GuardState + Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let m = state.guards().member(authorization(parts)).await?;
        Ok(Self(m))
    }
}

/// The signed-in staff account; refuses the request otherwise (Go `Guards.AdminAuth`).
#[derive(Debug, Clone)]
pub struct AdminAuth(pub AdminPrincipal);

impl<S> FromRequestParts<S> for AdminAuth
where
    S: GuardState + Send + Sync,
{
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let a = state.guards().admin(authorization(parts)).await?;
        Ok(Self(a))
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use axum::Router;
    use axum::body::Body;
    use axum::extract::State;
    use axum::http::Request;
    use axum::routing::get;
    use rb_kernel_core::AppError;

    use super::{
        AdminAuth, AdminPrincipal, AdminValidator, AlreadyBound, GuardState, Guards, MemberAuth,
        MemberPrincipal, MemberValidator, ValidateFuture, bearer,
    };
    use crate::testutil::{call, json_of};
    use crate::{Json, ModuleRouter, OpenApiRouter};

    /// A module state holding the `Guards` of `Deps`, as a module's use cases do.
    struct Cases {
        guards: Arc<Guards>,
    }

    impl GuardState for Cases {
        fn guards(&self) -> &Guards {
            &self.guards
        }
    }

    async fn me(State(_): State<Arc<Cases>>, MemberAuth(m): MemberAuth) -> Json<String> {
        Json(m.user_id)
    }

    async fn staff(AdminAuth(a): AdminAuth) -> Json<String> {
        Json(a.role)
    }

    /// The extractors compile in handlers of a module router (the acceptance sample).
    #[allow(dead_code)]
    fn sample() -> ModuleRouter {
        OpenApiRouter::new()
            .route("/me", get(me))
            .route("/staff", get(staff))
            .with_state(Arc::new(Cases {
                guards: Arc::new(Guards::new()),
            }))
    }

    struct Member;

    impl MemberValidator for Member {
        fn validate_member_token<'a>(
            &'a self,
            token: &'a str,
        ) -> ValidateFuture<'a, MemberPrincipal> {
            Box::pin(async move {
                if token == "revoked" {
                    return Err(AppError::new(401, "SESSION_REVOKED", "session revoked"));
                }
                Ok(MemberPrincipal {
                    user_id: token.to_owned(),
                    session_id: "s1".into(),
                    status: "ACTIVE".into(),
                })
            })
        }
    }

    struct Staff;

    impl AdminValidator for Staff {
        fn validate_admin_token<'a>(
            &'a self,
            token: &'a str,
        ) -> ValidateFuture<'a, AdminPrincipal> {
            Box::pin(async move {
                Ok(AdminPrincipal {
                    admin_id: token.to_owned(),
                    session_id: "s1".into(),
                    role: "ADMIN".into(),
                })
            })
        }
    }

    fn router(guards: Guards) -> Router {
        Router::new()
            .route("/me", get(me))
            .route("/staff", get(staff))
            .with_state(Arc::new(Cases {
                guards: Arc::new(guards),
            }))
    }

    fn bound() -> Guards {
        let g = Guards::new();
        g.bind_member(Arc::new(Member)).unwrap();
        g.bind_admin(Arc::new(Staff)).unwrap();
        g
    }

    fn req(path: &str, authorization: Option<&str>) -> Request<Body> {
        let mut b = Request::builder().uri(path);
        if let Some(a) = authorization {
            b = b.header("authorization", a);
        }
        b.body(Body::empty()).unwrap()
    }

    #[test]
    fn bearer_parses_like_go() {
        assert_eq!(bearer(Some("Bearer abc")), Some("abc"));
        assert_eq!(bearer(Some("bearer abc")), Some("abc"));
        assert_eq!(bearer(Some("BEARER abc")), Some("abc"));
        assert_eq!(bearer(Some("bEaReR   abc  ")), Some("abc"));
        assert_eq!(bearer(Some("Bearer ")), None);
        assert_eq!(bearer(Some("Bearer")), None);
        assert_eq!(bearer(Some("Basic dXNlcjpwYXNz")), None);
        assert_eq!(bearer(Some("Bearerabcdefgh")), None);
        assert_eq!(bearer(Some("")), None);
        assert_eq!(bearer(None), None);
        // A multi-byte character across the prefix boundary is refused, not a panic.
        assert_eq!(bearer(Some("Beare\u{e9}abc")), None);
    }

    #[tokio::test]
    async fn bearer_token_reaches_the_handler() {
        let app = router(bound());
        let (status, _, body) = json_of(call(&app, req("/me", Some("bearer  tok1 "))).await).await;
        assert_eq!((status.as_u16(), body), (200, "tok1".into()));
        let (status, _, body) = json_of(call(&app, req("/staff", Some("Bearer a1"))).await).await;
        assert_eq!((status.as_u16(), body), (200, "ADMIN".into()));
    }

    #[tokio::test]
    async fn missing_header() {
        let app = router(bound());
        for path in ["/me", "/staff"] {
            let res = call(&app, req(path, None)).await;
            assert_eq!(res.headers()["content-type"], "application/problem+json");
            let (status, _, body) = json_of(res).await;
            assert_eq!(status, 401, "{path}");
            assert_eq!(body["code"], "UNAUTHENTICATED");
            assert_eq!(body["detail"], "missing bearer token");
        }
    }

    #[tokio::test]
    async fn wrong_scheme() {
        let app = router(bound());
        for path in ["/me", "/staff"] {
            for h in ["Basic dXNlcjpwYXNz", "Bearer ", "Token abcdefgh"] {
                let (status, _, body) = json_of(call(&app, req(path, Some(h))).await).await;
                assert_eq!(status, 401, "{path} {h}");
                assert_eq!(body["code"], "UNAUTHENTICATED");
            }
        }
    }

    #[tokio::test]
    async fn unbound_validator() {
        let app = router(Guards::new());
        for path in ["/me", "/staff"] {
            let (status, _, body) = json_of(call(&app, req(path, Some("Bearer tok"))).await).await;
            assert_eq!(status, 500, "{path}");
            assert_eq!(body["code"], "INTERNAL");
            assert!(!body.to_string().contains("no validator"), "cause hidden");
        }
        // Binding only the member validator leaves the admin guard unbound.
        let g = Guards::new();
        g.bind_member(Arc::new(Member)).unwrap();
        let app = router(g);
        assert_eq!(call(&app, req("/me", Some("Bearer t"))).await.status(), 200);
        assert_eq!(
            call(&app, req("/staff", Some("Bearer t"))).await.status(),
            500
        );
    }

    #[tokio::test]
    async fn refusal_passes_through() {
        let app = router(bound());
        let (status, _, body) = json_of(call(&app, req("/me", Some("Bearer revoked"))).await).await;
        assert_eq!(status, 401);
        assert_eq!(body["code"], "SESSION_REVOKED");
        assert_eq!(body["detail"], "session revoked");
    }

    #[test]
    fn second_bind_fails() {
        let g = Guards::new();
        assert!(g.bind_member(Arc::new(Member)).is_ok());
        let err = g.bind_member(Arc::new(Member)).unwrap_err();
        assert_eq!(err, AlreadyBound("member"));
        assert_eq!(
            err.to_string(),
            "guards: the member validator is already bound"
        );
        assert!(g.bind_admin(Arc::new(Staff)).is_ok());
        assert_eq!(
            g.bind_admin(Arc::new(Staff)).unwrap_err(),
            AlreadyBound("admin")
        );
    }
}
