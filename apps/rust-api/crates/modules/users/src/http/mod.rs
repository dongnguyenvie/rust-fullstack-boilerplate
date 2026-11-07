//! The HTTP layer: one file per operation, named after its `operationId` in snake_case, each with
//! its handler and its query / path / body DTOs. `router` lists them; `rb_app` nests the result
//! under `/v1`.

mod complete_onboarding;
mod delete_account;
mod me;
mod member;
mod members;
mod restore_account;
mod schemas;
mod update_locale;
mod update_onboarding;

use std::sync::Arc;

use rb_kernel_http::{ModuleRouter, OpenApiRouter, routes};

use crate::app::UseCases;

/// The module's routes and their contract, the use cases applied as state.
pub fn router(cases: Arc<UseCases>) -> ModuleRouter {
    OpenApiRouter::new()
        .routes(routes!(me::me))
        .routes(routes!(update_onboarding::update_onboarding))
        .routes(routes!(complete_onboarding::complete_onboarding))
        .routes(routes!(update_locale::update_locale))
        .routes(routes!(members::members))
        .routes(routes!(member::member))
        .routes(routes!(delete_account::delete_account))
        .routes(routes!(restore_account::restore_account))
        // gen:operations
        .with_state(cases)
}
