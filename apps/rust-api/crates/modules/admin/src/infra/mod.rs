//! The sqlx repository of the admin module.

mod moderation_reads;
mod store;

pub use store::PgStore;
