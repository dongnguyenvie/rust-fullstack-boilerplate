//! The HTTP layer: one file per operation, named after its `operationId` in snake_case, each with
//! its handler and its query / path / body DTOs. `router` lists them; `rb_app` nests the result
//! under `/v1`.

mod conversation;
mod conversations;
mod create_chat_photo_upload;
mod create_conversation;
mod messages;
mod realtime;
mod schemas;
mod send_message;
mod unsend_message;

pub use realtime::{ChatsRealtime, HubAnnouncer};

use std::sync::Arc;

use rb_kernel_http::{ModuleRouter, OpenApiRouter, routes};

use crate::app::UseCases;

/// The module's routes and their contract, the use cases applied as state.
pub fn router(cases: Arc<UseCases>) -> ModuleRouter {
    OpenApiRouter::new()
        .routes(routes!(conversations::conversations))
        .routes(routes!(create_conversation::create_conversation))
        .routes(routes!(conversation::conversation))
        .routes(routes!(messages::messages))
        .routes(routes!(send_message::send_message))
        .routes(routes!(unsend_message::unsend_message))
        .routes(routes!(create_chat_photo_upload::create_chat_photo_upload))
        // gen:operations
        .with_state(cases)
}
