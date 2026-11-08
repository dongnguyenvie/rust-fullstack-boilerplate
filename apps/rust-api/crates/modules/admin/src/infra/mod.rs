//! The sqlx repository of the admin module.

mod audit_events;
mod staff_accounts;
mod store;

pub use store::PgStore;
