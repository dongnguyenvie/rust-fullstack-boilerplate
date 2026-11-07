//! Row ids: UUID v7 (time-sortable), generated in Rust, never by the database (ENG-598). Ordering
//! by id is chronological, so an id is a stable keyset cursor.

use uuid::Uuid;

/// A new UUID v7.
pub fn new() -> Uuid {
    Uuid::now_v7()
}

/// A new UUID v7 as its canonical string.
pub fn new_string() -> String {
    new().to_string()
}

/// Whether `s` parses as a UUID.
pub fn valid(s: &str) -> bool {
    Uuid::parse_str(s).is_ok()
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: ids are v7, time-ordered and valid() accepts them"]
    fn v7_ids() {}
}
