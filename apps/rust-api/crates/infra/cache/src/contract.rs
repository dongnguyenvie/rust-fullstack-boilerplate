//! Shared driver suite (feature `contract`): every driver runs the same cases in RB-1.20; the
//! redis driver only when `REDIS_URL` is set. Skipped stubs until then (ENG-441).

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: get/set round trip copies values, missing key is None"]
    fn get_set_roundtrip() {}
    #[test]
    #[ignore = "test ticket: ttl expires an entry; zero ttl keeps it until deleted"]
    fn ttl_expiry() {}
    #[test]
    #[ignore = "test ticket: delete ignores missing keys"]
    fn delete_missing_keys() {}
    #[test]
    #[ignore = "test ticket: incr starts at 1, keeps the expiry of an existing key, NotInteger on text"]
    fn incr_fixed_window() {}
    #[test]
    #[ignore = "test ticket: calls after close fail with Closed"]
    fn closed_fails() {}
}
