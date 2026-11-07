//! `rb_mod_appconfig`: the reference module (RB-1.16): the public reads `appStatus`,
//! `legalDocumentVersions` and `legalDocument`, and the [`LegalProvider`] other modules consume through `rb_mod_appconfig_port`. Port of Go
//! `apps/api/module/appconfig`; admin operations come with the admin plan.
//!
//! Layout every module follows (RB-1 Design):
//! - [`domain`]: entities and rules, no IO.
//! - [`app`]: one use case per file; the traits it needs (the repository) are declared in
//!   `app::ports`, so the use cases never see sqlx.
//! - [`infra`]: the sqlx repository that implements those traits.
//! - [`http`]: one file per operation (handler, query / path / response DTOs), plus the router.
//!
//! `AppConfigModule::new` only wires structs: no query, no dial (the offline build of
//! `rb_bin_cli openapi` calls it).

pub mod app;
pub mod domain;
pub mod http;
pub mod infra;

use std::sync::Arc;

use rb_kernel_platform::{Deps, Module, ModuleRouter};

pub use crate::app::LegalProvider;
use crate::app::UseCases;

/// The module name: the tag of its operations.
pub const NAME: &str = "appconfig";

/// The appconfig module, built once at boot by `rb_app::modules::appconfig`.
pub struct AppConfigModule {
    cases: Arc<UseCases>,
}

impl AppConfigModule {
    /// Wires the repository and the use cases on the shared components.
    pub fn new(deps: &Deps) -> Self {
        let repo = Arc::new(infra::PgStore);
        Self {
            cases: Arc::new(UseCases::new(
                repo,
                deps.db.clone(),
                deps.cache.clone(),
                deps.clock.clone(),
            )),
        }
    }

    /// The provider other modules consume through the port crate.
    pub fn legal(&self) -> Arc<LegalProvider> {
        Arc::new(LegalProvider::new(self.cases.clone()))
    }
}

impl Module for AppConfigModule {
    fn name(&self) -> &'static str {
        NAME
    }

    fn router(&self) -> ModuleRouter {
        http::router(self.cases.clone())
    }
}

#[cfg(test)]
pub(crate) mod testutil;

#[cfg(test)]
mod tests {
    use axum::body::Body;
    use axum::http::Request;
    use serde_json::Value;
    use tower::ServiceExt;

    use crate::testutil::cases;

    #[tokio::test]
    async fn router_operations() {
        let (_, doc) = rb_kernel_http::OpenApiRouter::new()
            .nest("/v1", crate::http::router(cases(Default::default())))
            .split_for_parts();
        let v: Value = serde_json::to_value(&doc).unwrap();
        let mut ops = Vec::new();
        for (path, item) in v["paths"].as_object().unwrap() {
            for (method, op) in item.as_object().unwrap() {
                assert_eq!(op["tags"], serde_json::json!(["appconfig"]), "{path}");
                ops.push((
                    method.clone(),
                    path.clone(),
                    op["operationId"].as_str().unwrap().to_owned(),
                ));
            }
        }
        ops.sort();
        assert_eq!(
            ops,
            [
                (
                    "get".to_owned(),
                    "/v1/app/status".to_owned(),
                    "appStatus".to_owned()
                ),
                (
                    "get".to_owned(),
                    "/v1/legal-documents".to_owned(),
                    "legalDocumentVersions".to_owned()
                ),
                (
                    "get".to_owned(),
                    "/v1/legal-documents/{type}".to_owned(),
                    "legalDocument".to_owned()
                ),
            ]
        );
        // The same routes answer.
        let (router, _) = rb_kernel_http::OpenApiRouter::new()
            .nest("/v1", crate::http::router(cases(Default::default())))
            .split_for_parts();
        let res = router
            .oneshot(
                Request::builder()
                    .uri("/v1/app/status")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), 200);
    }
}
