//! The HTTP layer: one file per operation, named after its `operationId` in snake_case, each with
//! its handler and its query / path / response DTOs. `router` lists them; `rb_app` nests the
//! result under `/v1`. Shapes match the Go operations (`pnpm check:rust-contract`).

mod app_status;
mod legal_document;
mod legal_document_versions;
mod schemas;

use std::sync::Arc;

use rb_kernel_http::{ModuleRouter, OpenApiRouter, routes};

use crate::app::UseCases;

/// The module's routes and their contract, the use cases applied as state.
pub fn router(cases: Arc<UseCases>) -> ModuleRouter {
    OpenApiRouter::new()
        .routes(routes!(app_status::app_status))
        .routes(routes!(legal_document_versions::legal_document_versions))
        .routes(routes!(legal_document::legal_document))
        .with_state(cases)
}
