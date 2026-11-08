//! The HTTP layer: one file per operation, named after its `operationId` in snake_case, each with
//! its handler and its query / path / body DTOs. `router` lists them; `rb_app` nests the result
//! under `/v1`.

mod marketing_email_consent;
mod notification_preferences;
mod register_push_token;
mod schemas;
mod set_marketing_email_opt_in;
mod unregister_push_token;
mod unsubscribe_marketing_email;
mod update_notification_preferences;
mod webhooks;

use std::sync::Arc;

use axum::routing::post;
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
        .routes(routes!(marketing_email_consent::marketing_email_consent))
        .routes(routes!(
            set_marketing_email_opt_in::set_marketing_email_opt_in
        ))
        .routes(routes!(
            unsubscribe_marketing_email::unsubscribe_marketing_email
        ))
        // The plain webhooks: not in the contract, like Go's `RegisterWebhooks`.
        .route("/email/unsubscribe", post(webhooks::one_click))
        .route("/email/events", post(webhooks::provider_events))
        .route("/email/events/ses", post(webhooks::ses_events))
        // gen:operations
        .with_state(cases)
}
