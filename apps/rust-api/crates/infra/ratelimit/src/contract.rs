//! Shared driver suite (feature `contract`): the limiter runs on the memory cache and, when
//! `REDIS_URL` is set, on the redis cache, in RB-1.20. Skipped stubs until then (ENG-441).

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: allows `limit` hits per window, refuses the next with retry_after"]
    fn limit_per_window() {}
    #[test]
    #[ignore = "test ticket: keys count independently; a new window resets the count"]
    fn keys_and_windows() {}
    #[test]
    #[ignore = "test ticket: limit 0 or window 0 always allows"]
    fn disabled_rule_allows() {}
}
