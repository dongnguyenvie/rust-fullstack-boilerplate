//! The sqlx repository (runtime queries, `FromRow`, no `query!` macros, ENG-582).

mod notifications_reads;
mod store;

pub use store::PgStore;
