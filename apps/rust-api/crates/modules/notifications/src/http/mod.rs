//! The HTTP layer: one file per operation, named after its `operationId` in snake_case, each with
//! its handler and its query / path / body DTOs. `router` lists them; `rb_app` nests the result
//! under `/v1`.

mod notification_preferences;
mod register_push_token;
mod schemas;
mod unregister_push_token;
mod update_notification_preferences;

use std::sync::Arc;

use rb_kernel_http::{ModuleRouter, OpenApiRouter, routes};

use crate::app::UseCases;

/// The module's routes and their contract, the use cases applied as state.
pub fn router(cases: Arc<UseCases>) -> ModuleRouter {
    OpenApiRouter::new()
        .routes(routes!(register_push_token::register_push_token))
        .routes(routes!(unregister_push_token::unregister_push_token))
        .routes(routes!(notification_preferences::notification_preferences))
        .routes(routes!(
            update_notification_preferences::update_notification_preferences
        ))
        // gen:operations
        .with_state(cases)
}
