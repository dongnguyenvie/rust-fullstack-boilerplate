//! Adapters between modules (ENG-583): a consumer declares in its own crate the trait it needs;
//! the adapter here implements that trait on the provider module's `*_port`, so modules never
//! depend on each other. One file per consumer–provider pair: `adapters/<consumer>_<provider>.rs`.

mod auth_appconfig;
mod auth_moderation;
mod auth_subscriptions;
mod auth_users;
mod support_admin;
mod support_files;
mod support_users;
mod users_auth;
mod users_exports;
mod users_photos;
mod users_safety;

pub use auth_appconfig::AuthAppConfig;
pub use auth_moderation::AuthModeration;
pub use auth_users::AuthUsers;
pub use support_admin::SupportAdmin;
pub use support_files::SupportFiles;
pub use support_users::SupportUsers;
pub use users_auth::UsersAuth;
pub use users_exports::UsersExports;
pub use users_photos::UsersPhotos;
pub use users_safety::UsersSafety;
