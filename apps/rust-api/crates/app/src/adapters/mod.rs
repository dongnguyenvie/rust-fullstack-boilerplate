//! Adapters between modules (ENG-583): a consumer declares in its own crate the trait it needs;
//! the adapter here implements that trait on the provider module's `*_port`, so modules never
//! depend on each other. One file per consumer–provider pair: `adapters/<consumer>_<provider>.rs`.

mod users_auth;
mod users_photos;
mod users_safety;

pub use users_auth::UsersAuth;
pub use users_photos::UsersPhotos;
pub use users_safety::UsersSafety;
