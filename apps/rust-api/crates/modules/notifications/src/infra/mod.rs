//! The sqlx repository (runtime queries, `FromRow`, no `query!` macros, ENG-582).

mod consents;
mod store;

pub use store::PgStore;
